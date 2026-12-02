//! Google Gemini provider implementation

use super::adapter::*;
use anyhow::Result;
use async_trait::async_trait;
use reqwest::Client;
use serde_json::{json, Value};
use futures::{Stream, StreamExt, stream};

pub struct GeminiProvider {
    client: Client,
}

impl GeminiProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }
}

impl Default for GeminiProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for GeminiProvider {
    fn name(&self) -> &'static str {
        "gemini"
    }
    
    fn display_name(&self) -> &'static str {
        "Google Gemini"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://generativelanguage.googleapis.com/v1beta"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "x-goog-api-key"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::GoogApiKey
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let resp = self.client
            .get(&url)
            .query(&[("key", api_key)])
            .send()
            .await?;
        
        if !resp.status().is_success() {
            let err = resp.text().await.unwrap_or_default();
            return Err(anyhow::anyhow!("Validation failed: {}", err));
        }
        Ok(())
    }
    
    async fn list_models(&self, api_key: &str, base_url: Option<&str>) -> Result<Vec<ModelInfo>> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let resp = self.client
            .get(&url)
            .query(&[("key", api_key)])
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        let empty_vec = vec![];
        let models = data["models"].as_array().unwrap_or(&empty_vec);
        
        let mut result = Vec::new();
        for model in models {
            let id = model["name"].as_str().unwrap_or("").replace("models/", "");
            if id.contains("gemini") {
                let supports_reasoning = id.contains("1.5") || id.contains("2.0") || id.contains("flash-thinking");
                
                let mut reasoning_levels = vec![ReasoningLevel::Flash];
                if supports_reasoning {
                    reasoning_levels.extend([ReasoningLevel::Light, ReasoningLevel::Deep, ReasoningLevel::Ultra, ReasoningLevel::StudioMax]);
                }
                
                result.push(ModelInfo {
                    id: id.clone(),
                    name: id.clone(),
                    display_name: format!("Gemini {}", id),
                    description: None,
                    context_window: get_context_window(&id),
                    max_output_tokens: get_max_output(&id),
                    supports_reasoning,
                    reasoning_levels,
                    pricing: get_pricing(&id),
                    capabilities: vec![
                        ModelCapability::Chat,
                        ModelCapability::FunctionCalling,
                        if supports_reasoning { ModelCapability::Reasoning } else { continue; },
                        ModelCapability::JsonMode,
                        ModelCapability::Vision,
                    ],
                    is_deprecated: false,
                });
            }
        }
        
        Ok(result)
    }
    
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse> {
        let url = format!(
            "{}/models/{}:generateContent",
            base_url.unwrap_or(self.default_base_url()),
            request.model
        );
        let body = self.build_request(request, api_key)?;
        
        let resp = self.client
            .post(&url)
            .query(&[("key", api_key)])
            .json(&body)
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        self.parse_response(&data)
    }
    
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>> {
        let url = format!(
            "{}/models/{}:streamGenerateContent?alt=sse",
            base_url.unwrap_or(self.default_base_url()),
            request.model
        );
        let body = self.build_request(request, api_key)?;
        
        let resp = self.client
            .post(&url)
            .query(&[("key", api_key)])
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
                            if let Ok(Some(chunk)) = GeminiProvider::new().parse_chunk(line) {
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
    
    fn supports_reasoning(&self, model: &str, level: ReasoningLevel) -> bool {
        let is_reasoning_model = model.contains("1.5") || model.contains("2.0") || model.contains("flash-thinking");
        match level {
            ReasoningLevel::Flash => true,
            ReasoningLevel::Light | ReasoningLevel::Deep | ReasoningLevel::Ultra | ReasoningLevel::StudioMax => is_reasoning_model,
        }
    }
    
    fn get_reasoning_params(&self, model: &str, level: ReasoningLevel) -> Option<Value> {
        if !self.supports_reasoning(model, level) {
            return None;
        }
        
        let budget = match level {
            ReasoningLevel::Flash => return None,
            ReasoningLevel::Light => 1024,
            ReasoningLevel::Deep => 4096,
            ReasoningLevel::Ultra => 16384,
            ReasoningLevel::StudioMax => 32768,
        };
        
        Some(json!({ "thinkingConfig": { "thinkingBudget": budget } }))
    }
    
    fn build_request(&self, request: ChatRequest, _api_key: &str) -> Result<Value> {
        let mut contents = Vec::new();
        
        // System prompt
        if let Some(system) = request.system_prompt {
            contents.push(json!({
                "role": "user",
                "parts": [{ "text": system }]
            }));
            contents.push(json!({
                "role": "model",
                "parts": [{ "text": "Understood." }]
            }));
        }
        
        // Convert messages
        for msg in request.messages {
            let role = match msg.role {
                MessageRole::User => "user",
                MessageRole::Assistant => "model",
                MessageRole::System => "user",
                MessageRole::Tool => "user",
            };
            
            contents.push(json!({
                "role": role,
                "parts": [{ "text": msg.content }]
            }));
        }
        
        let mut generation_config = json!({});
        
        if let Some(temp) = request.temperature {
            generation_config["temperature"] = json!(temp);
        }
        if let Some(max_tokens) = request.max_tokens {
            generation_config["maxOutputTokens"] = json!(max_tokens);
        }
        
        // Add reasoning params
        if let Some(level) = request.reasoning_level {
            if let Some(params) = self.get_reasoning_params(&request.model, level) {
                generation_config["thinkingConfig"] = params["thinkingConfig"].clone();
            }
        }
        
        let mut body = json!({
            "contents": contents,
            "generationConfig": generation_config,
        });
        
        // Add tools if provided
        if let Some(tools) = request.tools {
            body["tools"] = json!([{ "functionDeclarations": tools.iter().map(|t| &t.function).collect::<Vec<_>>() }]);
        }
        
        Ok(body)
    }
    
    fn parse_response(&self, body: &Value) -> Result<ChatResponse> {
        let empty_vec = vec![];
        let candidates = body["candidates"].as_array().unwrap_or(&empty_vec);
        let candidate = &candidates[0];
        let content = &candidate["content"];
        let parts = content["parts"].as_array().unwrap_or(&empty_vec);
        
        let text = parts.iter()
            .filter_map(|p| p["text"].as_str())
            .collect::<Vec<_>>()
            .join("");
        
        let tool_calls = parts.iter()
            .filter_map(|p| p["functionCall"].as_object())
            .map(|fc| ToolCall {
                id: uuid::Uuid::new_v4().to_string(),
                r#type: "function".to_string(),
                function: ToolCallFunction {
                    name: fc["name"].as_str().unwrap_or("").to_string(),
                    arguments: fc["args"].to_string(),
                },
            })
            .collect::<Vec<_>>();
        
        let has_tool_calls = !tool_calls.is_empty();
        
        Ok(ChatResponse {
            id: uuid::Uuid::new_v4().to_string(),
            model: "".to_string(),
            choices: vec![ChatChoice {
                index: 0,
                message: ChatMessage {
                    role: MessageRole::Assistant,
                    content: text,
                    name: None,
                    tool_calls: if has_tool_calls { Some(tool_calls) } else { None },
                    tool_call_id: None,
                },
                finish_reason: if has_tool_calls { FinishReason::ToolCalls } else { FinishReason::Stop },
            }],
            usage: body.get("usageMetadata").map(|u| Usage {
                prompt_tokens: u["promptTokenCount"].as_u64().unwrap_or(0) as u32,
                completion_tokens: u["candidatesTokenCount"].as_u64().unwrap_or(0) as u32,
                total_tokens: u["totalTokenCount"].as_u64().unwrap_or(0) as u32,
            }),
        })
    }
    
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>> {
        if line.is_empty() {
            return Ok(None);
        }
        
        let chunk: Value = serde_json::from_str(line)?;
        let empty_vec = Vec::new();
        let candidates = chunk["candidates"].as_array().unwrap_or(&empty_vec);
        
        if let Some(candidate) = candidates.first() {
            let content = &candidate["content"];
            let parts = content["parts"].as_array().unwrap_or(&empty_vec);
            
            let text = parts.iter()
                .filter_map(|p| p["text"].as_str())
                .collect::<Vec<_>>()
                .join("");
            
            if !text.is_empty() {
                return Ok(Some(ChatChunk {
                    id: "".to_string(),
                    model: "".to_string(),
                    choices: vec![ChatChunkChoice {
                        index: 0,
                        delta: ChatDelta {
                            role: None,
                            content: Some(text),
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
        if let Ok(Some(chunk)) = GeminiProvider::new().parse_chunk(line) {
            chunks.push(chunk);
        }
    }
    Ok(chunks)
}

fn get_context_window(model: &str) -> u32 {
    if model.contains("1.5-pro") { 2_000_000 }
    else if model.contains("1.5-flash") { 1_000_000 }
    else if model.contains("2.0") { 2_000_000 }
    else { 32_768 }
}

fn get_max_output(model: &str) -> u32 {
    8192
}

fn get_pricing(model: &str) -> Option<ModelPricing> {
    let (input, output) = if model.contains("1.5-pro") { (1.25, 5.00) }
    else if model.contains("1.5-flash") { (0.075, 0.30) }
    else if model.contains("2.0") { (0.50, 2.00) }
    else { return None };
    
    Some(ModelPricing {
        input_per_1k: input,
        output_per_1k: output,
        currency: "USD".to_string(),
    })
}