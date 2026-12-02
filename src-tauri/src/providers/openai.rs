//! OpenAI provider implementation

use super::adapter::*;
use anyhow::Result;
use async_trait::async_trait;
use reqwest::Client;
use serde_json::{json, Value};
use std::sync::Arc;
use futures::{Stream, StreamExt, stream};

pub struct OpenAIProvider {
    client: Client,
}

impl OpenAIProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }
}

impl Default for OpenAIProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for OpenAIProvider {
    fn name(&self) -> &'static str {
        "openai"
    }
    
    fn display_name(&self) -> &'static str {
        "OpenAI"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://api.openai.com/v1"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "Authorization"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::Bearer
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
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
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let resp = self.client
            .get(&url)
            .header("Authorization", format!("Bearer {}", api_key))
            .send()
            .await?;
        
        let data: Value = resp.json().await?;
        let empty_vec = vec![];
        let models = data["data"].as_array().unwrap_or(&empty_vec);
        
        let mut result = Vec::new();
        for model in models {
            let id = model["id"].as_str().unwrap_or("");
            // Filter to relevant models
            if id.contains("gpt") || id.contains("o1") || id.contains("o3") {
                let supports_reasoning = id.contains("o1") || id.contains("o3");
                let mut reasoning_levels = vec![ReasoningLevel::Flash];
                if supports_reasoning {
                    reasoning_levels.extend([ReasoningLevel::Light, ReasoningLevel::Deep, ReasoningLevel::Ultra]);
                }
                
                result.push(ModelInfo {
                    id: id.to_string(),
                    name: id.to_string(),
                    display_name: format!("OpenAI {}", id),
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
                        ModelCapability::ParallelTools,
                    ],
                    is_deprecated: false,
                });
            }
        }
        
        Ok(result)
    }
    
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse> {
        let url = format!("{}/chat/completions", base_url.unwrap_or(self.default_base_url()));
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
        let url = format!("{}/chat/completions", base_url.unwrap_or(self.default_base_url()));
        let body = self.build_request(request, api_key)?;
        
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
                            if let Ok(Some(chunk)) = OpenAIProvider::new().parse_chunk(line) {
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
        let is_reasoning_model = model.contains("o1") || model.contains("o3");
        match level {
            ReasoningLevel::Flash => true,
            ReasoningLevel::Light | ReasoningLevel::Deep | ReasoningLevel::Ultra => is_reasoning_model,
            ReasoningLevel::StudioMax => false, // Only for Anthropic/Gemini
        }
    }
    
    fn get_reasoning_params(&self, model: &str, level: ReasoningLevel) -> Option<Value> {
        if !self.supports_reasoning(model, level) {
            return None;
        }
        
        let effort = match level {
            ReasoningLevel::Flash => return None,
            ReasoningLevel::Light => "low",
            ReasoningLevel::Deep => "medium",
            ReasoningLevel::Ultra => "high",
            ReasoningLevel::StudioMax => return None,
        };
        
        Some(json!({ "reasoning_effort": effort }))
    }
    
    fn build_request(&self, request: ChatRequest, _api_key: &str) -> Result<Value> {
        let mut body = json!({
            "model": request.model,
            "messages": request.messages,
            "stream": request.stream,
        });
        
        if let Some(temp) = request.temperature {
            body["temperature"] = json!(temp);
        }
        if let Some(max_tokens) = request.max_tokens {
            body["max_tokens"] = json!(max_tokens);
        }
        if let Some(tools) = request.tools {
            body["tools"] = json!(tools);
            body["tool_choice"] = json!(request.tool_choice.unwrap_or(ToolChoice::Auto));
        }
        if let Some(system) = request.system_prompt {
            // Prepend system message
            let mut msgs = vec![json!({"role": "system", "content": system})];
            for msg in request.messages {
                msgs.push(json!({
                    "role": msg.role.to_string().to_lowercase(),
                    "content": msg.content,
                }));
            }
            body["messages"] = json!(msgs);
        }
        
        // Add reasoning params
        if let Some(level) = request.reasoning_level {
            if let Some(params) = self.get_reasoning_params(&request.model, level) {
                body["reasoning_effort"] = params["reasoning_effort"].clone();
            }
        }
        
        Ok(body)
    }
    
    fn parse_response(&self, body: &Value) -> Result<ChatResponse> {
        let choice = &body["choices"][0];
        let message = &choice["message"];
        
        let tool_calls = message["tool_calls"].as_array().map(|arr| {
            arr.iter().map(|tc| ToolCall {
                id: tc["id"].as_str().unwrap_or("").to_string(),
                r#type: tc["type"].as_str().unwrap_or("function").to_string(),
                function: ToolCallFunction {
                    name: tc["function"]["name"].as_str().unwrap_or("").to_string(),
                    arguments: tc["function"]["arguments"].as_str().unwrap_or("").to_string(),
                },
            }).collect()
        });
        
        Ok(ChatResponse {
            id: body["id"].as_str().unwrap_or("").to_string(),
            model: body["model"].as_str().unwrap_or("").to_string(),
            choices: vec![ChatChoice {
                index: 0,
                message: ChatMessage {
                    role: MessageRole::Assistant,
                    content: message["content"].as_str().unwrap_or("").to_string(),
                    name: None,
                    tool_calls,
                    tool_call_id: None,
                },
                finish_reason: parse_finish_reason(choice["finish_reason"].as_str()),
            }],
            usage: body.get("usage").map(|u| Usage {
                prompt_tokens: u["prompt_tokens"].as_u64().unwrap_or(0) as u32,
                completion_tokens: u["completion_tokens"].as_u64().unwrap_or(0) as u32,
                total_tokens: u["total_tokens"].as_u64().unwrap_or(0) as u32,
            }),
        })
    }
    
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>> {
        if line.is_empty() || line == "data: [DONE]" {
            return Ok(None);
        }
        
        if let Some(data) = line.strip_prefix("data: ") {
            let chunk: Value = serde_json::from_str(data)?;
            let choice = &chunk["choices"][0];
            let delta = &choice["delta"];
            
            return Ok(Some(ChatChunk {
                id: chunk["id"].as_str().unwrap_or("").to_string(),
                model: chunk["model"].as_str().unwrap_or("").to_string(),
                choices: vec![ChatChunkChoice {
                    index: 0,
                    delta: ChatDelta {
                        role: delta["role"].as_str().and_then(|r| serde_json::from_str(&format!("\"{}\"", r)).ok()),
                        content: delta["content"].as_str().map(|s| s.to_string()),
                        reasoning: None, // OpenAI doesn't stream reasoning
                        tool_calls: delta["tool_calls"].as_array().map(|arr| {
                            arr.iter().map(|tc| ToolCall {
                                id: tc["id"].as_str().unwrap_or("").to_string(),
                                r#type: tc["type"].as_str().unwrap_or("function").to_string(),
                                function: ToolCallFunction {
                                    name: tc["function"]["name"].as_str().unwrap_or("").to_string(),
                                    arguments: tc["function"]["arguments"].as_str().unwrap_or("").to_string(),
                                },
                            }).collect()
                        }),
                    },
                    finish_reason: choice["finish_reason"].as_str().and_then(|s| Some(parse_finish_reason(Some(s)))),
                }],
                usage: None,
            }));
        }
        
        Ok(None)
    }
}

/// Parse SSE stream from OpenAI
fn parse_sse_stream(text: &str) -> Result<Vec<ChatChunk>> {
    let mut chunks = Vec::new();
    for line in text.lines() {
        if let Ok(Some(chunk)) = OpenAIProvider::new().parse_chunk(line) {
            chunks.push(chunk);
        }
    }
    Ok(chunks)
}

fn get_context_window(model: &str) -> u32 {
    if model.contains("gpt-4o") { 128_000 }
    else if model.contains("gpt-4") { 8_192 }
    else if model.contains("gpt-3.5") { 16_384 }
    else if model.contains("o1") { 200_000 }
    else if model.contains("o3") { 200_000 }
    else { 4_096 }
}

fn get_max_output(model: &str) -> u32 {
    if model.contains("gpt-4o") { 16_384 }
    else if model.contains("gpt-4") { 4_096 }
    else if model.contains("gpt-3.5") { 4_096 }
    else if model.contains("o1") { 100_000 }
    else if model.contains("o3") { 100_000 }
    else { 2_048 }
}

fn get_pricing(model: &str) -> Option<ModelPricing> {
    let (input, output) = if model.contains("gpt-4o-mini") { (0.15, 0.60) }
    else if model.contains("gpt-4o") { (2.50, 10.00) }
    else if model.contains("gpt-4-turbo") { (10.00, 30.00) }
    else if model.contains("gpt-4") { (30.00, 60.00) }
    else if model.contains("gpt-3.5") { (0.50, 1.50) }
    else if model.contains("o1-preview") { (15.00, 60.00) }
    else if model.contains("o1-mini") { (3.00, 12.00) }
    else if model.contains("o3-mini") { (1.10, 4.40) }
    else { return None };
    
    Some(ModelPricing {
        input_per_1k: input,
        output_per_1k: output,
        currency: "USD".to_string(),
    })
}

fn parse_finish_reason(reason: Option<&str>) -> FinishReason {
    match reason {
        Some("stop") => FinishReason::Stop,
        Some("length") => FinishReason::Length,
        Some("tool_calls") => FinishReason::ToolCalls,
        Some("content_filter") => FinishReason::ContentFilter,
        _ => FinishReason::Error,
    }
}