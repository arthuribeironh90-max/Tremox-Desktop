//! Anthropic provider implementation

use super::adapter::*;
use anyhow::Result;
use async_trait::async_trait;
use reqwest::Client;
use serde_json::{json, Value};
use futures::{Stream, StreamExt, stream};

pub struct AnthropicProvider {
    client: Client,
}

impl AnthropicProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }
}

impl Default for AnthropicProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for AnthropicProvider {
    fn name(&self) -> &'static str {
        "anthropic"
    }
    
    fn display_name(&self) -> &'static str {
        "Anthropic"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://api.anthropic.com/v1"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "x-api-key"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::ApiKey
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let resp = self.client
            .get(&url)
            .header("x-api-key", api_key)
            .header("anthropic-version", "2023-06-01")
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
            .header("x-api-key", api_key)
            .header("anthropic-version", "2023-06-01")
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        let empty_vec = vec![];
        let models = data["data"].as_array().unwrap_or(&empty_vec);
        
        let mut result = Vec::new();
        for model in models {
            let id = model["id"].as_str().unwrap_or("");
            let supports_reasoning = id.contains("3-5") || id.contains("3.5") || id.contains("3-7") || id.contains("3.7");
            
            let mut reasoning_levels = vec![ReasoningLevel::Flash];
            if supports_reasoning {
                reasoning_levels.extend([ReasoningLevel::Light, ReasoningLevel::Deep, ReasoningLevel::Ultra, ReasoningLevel::StudioMax]);
            }
            
            result.push(ModelInfo {
                id: id.to_string(),
                name: id.to_string(),
                display_name: format!("Anthropic {}", id),
                description: None,
                context_window: get_context_window(id),
                max_output_tokens: get_max_output(id),
                supports_reasoning,
                reasoning_levels,
                pricing: get_pricing(id),
                capabilities: vec![
                    ModelCapability::Chat,
                    ModelCapability::FunctionCalling,
                    if supports_reasoning { ModelCapability::Reasoning } else { continue; },
                    ModelCapability::JsonMode,
                ],
                is_deprecated: false,
            });
        }
        
        Ok(result)
    }
    
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse> {
        let url = format!("{}/messages", base_url.unwrap_or(self.default_base_url()));
        let body = self.build_request(request, api_key)?;
        
        let resp = self.client
            .post(&url)
            .header("x-api-key", api_key)
            .header("anthropic-version", "2023-06-01")
            .header("content-type", "application/json")
            .json(&body)
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        self.parse_response(&data)
    }
    
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>> {
        let url = format!("{}/messages", base_url.unwrap_or(self.default_base_url()));
        let body = self.build_request(request, api_key)?;
        
        let resp = self.client
            .post(&url)
            .header("x-api-key", api_key)
            .header("anthropic-version", "2023-06-01")
            .header("content-type", "application/json")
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
                            if let Ok(Some(chunk)) = AnthropicProvider::new().parse_chunk(line) {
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
        let is_reasoning_model = model.contains("3-5") || model.contains("3.5") || model.contains("3-7") || model.contains("3.7");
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
        
        Some(json!({ "thinking": { "type": "enabled", "budget_tokens": budget } }))
    }
    
    fn build_request(&self, request: ChatRequest, _api_key: &str) -> Result<Value> {
        let mut messages: Vec<Value> = Vec::new();
        
        // System prompt
        if let Some(system) = request.system_prompt {
            messages.push(json!({"role": "user", "content": system}));
            messages.push(json!({"role": "assistant", "content": "Understood."}));
        }
        
        // Convert messages
        for msg in request.messages {
            let role = match msg.role {
                MessageRole::User => "user",
                MessageRole::Assistant => "assistant",
                MessageRole::System => "user",
                MessageRole::Tool => "user",
            };
            
            messages.push(json!({
                "role": role,
                "content": msg.content
            }));
        }
        
        let mut body = json!({
            "model": request.model,
            "messages": messages,
            "stream": request.stream,
            "max_tokens": request.max_tokens.unwrap_or(4096),
        });
        
        if let Some(temp) = request.temperature {
            body["temperature"] = json!(temp);
        }
        
        // Add tools if provided
        if let Some(tools) = request.tools {
            body["tools"] = json!(tools);
            if let Some(choice) = request.tool_choice {
                let tool_choice = match choice {
                    ToolChoice::Auto => json!("auto"),
                    ToolChoice::Required => json!("any"),
                    ToolChoice::None => json!("none"),
                    ToolChoice::Function { name } => json!({ "name": name }),
                };
                body["tool_choice"] = tool_choice;
            }
        }
        
        // Add reasoning params
        if let Some(level) = request.reasoning_level {
            if let Some(params) = self.get_reasoning_params(&request.model, level) {
                body["thinking"] = params["thinking"].clone();
            }
        }
        
        Ok(body)
    }
    
    fn parse_response(&self, body: &Value) -> Result<ChatResponse> {
        let empty_vec = vec![];
        let content = body["content"].as_array().unwrap_or(&empty_vec);
        let text = content.iter()
            .filter_map(|c| c["text"].as_str())
            .collect::<Vec<_>>()
            .join("");
        
        let thinking = content.iter()
            .find(|c| c["type"] == "thinking")
            .and_then(|c| c["thinking"].as_str());
        
        let tool_calls = content.iter()
            .filter(|c| c["type"] == "tool_use")
            .map(|c| ToolCall {
                id: c["id"].as_str().unwrap_or("").to_string(),
                r#type: "function".to_string(),
                function: ToolCallFunction {
                    name: c["name"].as_str().unwrap_or("").to_string(),
                    arguments: c["input"].to_string(),
                },
            })
            .collect::<Vec<_>>();
        
        let has_tool_calls = !tool_calls.is_empty();
        
        Ok(ChatResponse {
            id: body["id"].as_str().unwrap_or("").to_string(),
            model: body["model"].as_str().unwrap_or("").to_string(),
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
            usage: body.get("usage").map(|u| Usage {
                prompt_tokens: u["input_tokens"].as_u64().unwrap_or(0) as u32,
                completion_tokens: u["output_tokens"].as_u64().unwrap_or(0) as u32,
                total_tokens: u["input_tokens"].as_u64().unwrap_or(0) as u32 + u["output_tokens"].as_u64().unwrap_or(0) as u32,
            }),
        })
    }
    
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>> {
        if line.is_empty() {
            return Ok(None);
        }
        
        if let Some(data) = line.strip_prefix("data: ") {
            let chunk: Value = serde_json::from_str(data)?;
            let event_type = chunk["type"].as_str().unwrap_or("");
            
            match event_type {
                "content_block_delta" => {
                    let delta = &chunk["delta"];
                    let text = delta["text"].as_str().unwrap_or("");
                    let thinking = delta["thinking"].as_str();
                    
                    return Ok(Some(ChatChunk {
                        id: chunk["message_id"].as_str().unwrap_or("").to_string(),
                        model: "".to_string(),
                        choices: vec![ChatChunkChoice {
                            index: 0,
                            delta: ChatDelta {
                                role: None,
                                content: if text.is_empty() { None } else { Some(text.to_string()) },
                                reasoning: thinking.map(|s| s.to_string()),
                                tool_calls: None,
                            },
                            finish_reason: None,
                        }],
                        usage: None,
                    }));
                }
                "message_stop" => {
                    return Ok(Some(ChatChunk {
                        id: "".to_string(),
                        model: "".to_string(),
                        choices: vec![ChatChunkChoice {
                            index: 0,
                            delta: ChatDelta { role: None, content: None, reasoning: None, tool_calls: None },
                            finish_reason: Some(FinishReason::Stop),
                        }],
                        usage: chunk.get("usage").map(|u| Usage {
                            prompt_tokens: u["input_tokens"].as_u64().unwrap_or(0) as u32,
                            completion_tokens: u["output_tokens"].as_u64().unwrap_or(0) as u32,
                            total_tokens: u["input_tokens"].as_u64().unwrap_or(0) as u32 + u["output_tokens"].as_u64().unwrap_or(0) as u32,
                        }),
                    }));
                }
                _ => {}
            }
        }
        
        Ok(None)
    }
}

fn parse_sse_stream(text: &str) -> Result<Vec<ChatChunk>> {
    let mut chunks = Vec::new();
    for line in text.lines() {
        if let Ok(Some(chunk)) = AnthropicProvider::new().parse_chunk(line) {
            chunks.push(chunk);
        }
    }
    Ok(chunks)
}

fn get_context_window(model: &str) -> u32 {
    if model.contains("3-5") || model.contains("3.5") || model.contains("3-7") || model.contains("3.7") { 200_000 }
    else { 200_000 }
}

fn get_max_output(model: &str) -> u32 {
    8192
}

fn get_pricing(model: &str) -> Option<ModelPricing> {
    let (input, output) = if model.contains("haiku") { (0.25, 1.25) }
    else if model.contains("sonnet") { (3.00, 15.00) }
    else if model.contains("opus") { (15.00, 75.00) }
    else { return None };
    
    Some(ModelPricing {
        input_per_1k: input,
        output_per_1k: output,
        currency: "USD".to_string(),
    })
}