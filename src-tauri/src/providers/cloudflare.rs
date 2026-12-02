//! Cloudflare Workers AI provider implementation

use super::adapter::*;
use anyhow::Result;
use async_trait::async_trait;
use reqwest::Client;
use serde_json::{json, Value};
use futures::{Stream, StreamExt, stream};

pub struct CloudflareProvider {
    client: Client,
}

impl CloudflareProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }
}

impl Default for CloudflareProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for CloudflareProvider {
    fn name(&self) -> &'static str {
        "cloudflare"
    }
    
    fn display_name(&self) -> &'static str {
        "Cloudflare Workers AI"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://api.cloudflare.com/client/v4"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "Authorization"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::Bearer
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        let url = format!("{}/accounts", base_url.unwrap_or(self.default_base_url()));
        let resp = self.client
            .get(&url)
            .header("Authorization", format!("Bearer {}", api_key))
            .send()
            .await?;
        
        if !resp.status().is_success() {
            let err = resp.text().await.unwrap_or_default();
            return Err(anyhow::anyhow!("Validation failed: {}", err));
        }
        Ok(())
    }
    
    async fn list_models(&self, api_key: &str, base_url: Option<&str>) -> Result<Vec<ModelInfo>> {
        // Cloudflare doesn't have a standard models endpoint
        // Return known models
        let models = vec![
            ("@cf/meta/llama-3.1-8b-instruct", "Llama 3.1 8B Instruct"),
            ("@cf/meta/llama-3.1-70b-instruct", "Llama 3.1 70B Instruct"),
            ("@cf/meta/llama-3.2-1b-instruct", "Llama 3.2 1B Instruct"),
            ("@cf/meta/llama-3.2-3b-instruct", "Llama 3.2 3B Instruct"),
            ("@cf/mistral/mistral-7b-instruct-v0.1", "Mistral 7B Instruct"),
            ("@cf/google/gemma-7b-it", "Gemma 7B IT"),
            ("@cf/microsoft/phi-2", "Phi-2"),
            ("@hf/thebloke/zephyr-7b-beta-awq", "Zephyr 7B Beta"),
            ("@hf/thebloke/neural-chat-7b-v3-1-awq", "Neural Chat 7B"),
            ("@cf/meta/llama-2-7b-chat-int8", "Llama 2 7B Chat (INT8)"),
        ];
        
        let mut result = Vec::new();
        for (id, name) in models {
            result.push(ModelInfo {
                id: id.to_string(),
                name: id.to_string(),
                display_name: format!("Cloudflare {}", name),
                description: None,
                context_window: 8192,
                max_output_tokens: 4096,
                supports_reasoning: false,
                reasoning_levels: vec![ReasoningLevel::Flash],
                pricing: None, // Free tier
                capabilities: vec![
                    ModelCapability::Chat,
                    ModelCapability::FunctionCalling,
                    ModelCapability::JsonMode,
                ],
                is_deprecated: false,
            });
        }
        
        Ok(result)
    }
    
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse> {
        let account_id = std::env::var("CLOUDFLARE_ACCOUNT_ID").ok();
        let base = base_url.unwrap_or(self.default_base_url());
        let url = format!("{}/accounts/{}/ai/run/{}", base, account_id.unwrap_or_default(), request.model);
        
        let body = self.build_request(request, api_key)?;
        
        let resp = self.client
            .post(&url)
            .header("Authorization", format!("Bearer {}", api_key))
            .json(&body)
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        self.parse_response(&data)
    }
    
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>> {
        let account_id = std::env::var("CLOUDFLARE_ACCOUNT_ID").ok();
        let base = base_url.unwrap_or(self.default_base_url());
        let url = format!("{}/accounts/{}/ai/run/{}", base, account_id.unwrap_or_default(), request.model);
        
        let body = self.build_request(request, api_key)?;
        let mut body = body;
        body["stream"] = json!(true);
        
        let resp = self.client
            .post(&url)
            .header("Authorization", format!("Bearer {}", api_key))
            .json(&body)
            .send()
            .await?;
        
        let byte_stream = resp.bytes_stream();
        let (tx, rx) = futures::channel::mpsc::unbounded();
        
        tokio::spawn(async move {
            let mut byte_stream = byte_stream;
            while let Some(chunk_result) = byte_stream.next().await {
                match chunk_result {
                    Ok(chunk) => {
                        let text = String::from_utf8_lossy(&chunk);
                        for line in text.lines() {
                            if let Ok(Some(chunk)) = CloudflareProvider::new().parse_chunk(line) {
                                if tx.unbounded_send(Ok(chunk)).is_err() {
                                    return;
                                }
                            }
                        }
                    }
                    Err(e) => {
                        let _ = tx.unbounded_send(Err(anyhow::anyhow!("Stream error: {}", e)));
                        return;
                    }
                }
            }
        });
        
        Ok(Box::new(futures::stream::StreamExt::boxed(rx)))
    }
    
    fn supports_reasoning(&self, _model: &str, level: ReasoningLevel) -> bool {
        matches!(level, ReasoningLevel::Flash)
    }
    
    fn get_reasoning_params(&self, _model: &str, _level: ReasoningLevel) -> Option<Value> {
        None
    }
    
    fn build_request(&self, request: ChatRequest, _api_key: &str) -> Result<Value> {
        let mut messages = Vec::new();
        
        if let Some(system) = request.system_prompt {
            messages.push(json!({"role": "system", "content": system}));
        }
        
        for msg in request.messages {
            let role = match msg.role {
                MessageRole::User => "user",
                MessageRole::Assistant => "assistant",
                MessageRole::System => "system",
                MessageRole::Tool => "tool",
            };
            
            messages.push(json!({
                "role": role,
                "content": msg.content
            }));
        }
        
        let mut body = json!({
            "messages": messages,
            "stream": request.stream,
        });
        
        if let Some(temp) = request.temperature {
            body["temperature"] = json!(temp);
        }
        if let Some(max_tokens) = request.max_tokens {
            body["max_tokens"] = json!(max_tokens);
        }
        
        Ok(body)
    }
    
    fn parse_response(&self, body: &Value) -> Result<ChatResponse> {
        let result = &body["result"];
        let response = &result["response"];
        
        Ok(ChatResponse {
            id: uuid::Uuid::new_v4().to_string(),
            model: "".to_string(),
            choices: vec![ChatChoice {
                index: 0,
                message: ChatMessage {
                    role: MessageRole::Assistant,
                    content: response.as_str().unwrap_or("").to_string(),
                    name: None,
                    tool_calls: None,
                    tool_call_id: None,
                },
                finish_reason: FinishReason::Stop,
            }],
            usage: None,
        })
    }
    
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>> {
        if line.is_empty() {
            return Ok(None);
        }
        
        if let Some(data) = line.strip_prefix("data: ") {
            let chunk: Value = serde_json::from_str(data)?;
            let response = chunk["response"].as_str().unwrap_or("");
            
            if !response.is_empty() {
                return Ok(Some(ChatChunk {
                    id: "".to_string(),
                    model: "".to_string(),
                    choices: vec![ChatChunkChoice {
                        index: 0,
                        delta: ChatDelta {
                            role: None,
                            content: Some(response.to_string()),
                            reasoning: None,
                            tool_calls: None,
                        },
                        finish_reason: None,
                    }],
                    usage: None,
                }));
            }
        }
        
        Ok(None)
    }
}

fn parse_sse_stream(text: &str) -> Result<Vec<ChatChunk>> {
    let mut chunks = Vec::new();
    for line in text.lines() {
        if let Ok(Some(chunk)) = CloudflareProvider::new().parse_chunk(line) {
            chunks.push(chunk);
        }
    }
    Ok(chunks)
}