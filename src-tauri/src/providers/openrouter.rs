//! OpenRouter provider implementation (OpenAI-compatible with extra headers)

use super::adapter::*;
use super::openai::OpenAIProvider;
use anyhow::Result;
use async_trait::async_trait;
use futures::{Stream, StreamExt, stream};
use reqwest::header::{HeaderMap, HeaderValue};

pub struct OpenRouterProvider {
    inner: OpenAIProvider,
}

impl OpenRouterProvider {
    pub fn new() -> Self {
        Self {
            inner: OpenAIProvider::new(),
        }
    }
}

impl Default for OpenRouterProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for OpenRouterProvider {
    fn name(&self) -> &'static str {
        "openrouter"
    }
    
    fn display_name(&self) -> &'static str {
        "OpenRouter"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://openrouter.ai/api/v1"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "Authorization"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::Bearer
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let mut headers = HeaderMap::new();
        headers.insert("Authorization", HeaderValue::from_str(&format!("Bearer {}", api_key))?);
        headers.insert("HTTP-Referer", HeaderValue::from_str("https://tremox.app")?);
        headers.insert("X-Title", HeaderValue::from_str("Tremox Desktop")?);
        
        let client = reqwest::Client::new();
        let resp = client.get(&url).headers(headers).send().await?;
        
        if !resp.status().is_success() {
            let err = resp.text().await.unwrap_or_default();
            return Err(anyhow::anyhow!("Validation failed: {}", err));
        }
        Ok(())
    }
    
    async fn list_models(&self, api_key: &str, base_url: Option<&str>) -> Result<Vec<ModelInfo>> {
        let url = format!("{}/models", base_url.unwrap_or(self.default_base_url()));
        let mut headers = HeaderMap::new();
        headers.insert("Authorization", HeaderValue::from_str(&format!("Bearer {}", api_key))?);
        headers.insert("HTTP-Referer", HeaderValue::from_str("https://tremox.app")?);
        headers.insert("X-Title", HeaderValue::from_str("Tremox Desktop")?);
        
        let client = reqwest::Client::new();
        let resp = client.get(&url).headers(headers).send().await?;
        
        let data: serde_json::Value = resp.json().await?;
        let empty_vec = vec![];
        let models = data["data"].as_array().unwrap_or(&empty_vec);
        
        let mut result = Vec::new();
        for model in models {
            let id = model["id"].as_str().unwrap_or("");
            let supports_reasoning = model["supported_parameters"].as_array()
                .map(|arr| arr.iter().any(|v| v.as_str().unwrap_or("").contains("reasoning")))
                .unwrap_or(false);
            
            let mut reasoning_levels = vec![ReasoningLevel::Flash];
            if supports_reasoning {
                reasoning_levels.extend([ReasoningLevel::Light, ReasoningLevel::Deep, ReasoningLevel::Ultra, ReasoningLevel::StudioMax]);
            }
            
            result.push(ModelInfo {
                id: id.to_string(),
                name: id.to_string(),
                display_name: format!("OpenRouter {}", model["name"].as_str().unwrap_or(id)),
                description: model["description"].as_str().map(|s| s.to_string()),
                context_window: model["context_length"].as_u64().unwrap_or(4096) as u32,
                max_output_tokens: model.get("top_provider")
                    .and_then(|p| p.get("max_completion_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(4096) as u32,
                supports_reasoning,
                reasoning_levels,
                pricing: model.get("pricing").map(|p| ModelPricing {
                    input_per_1k: p["prompt"].as_str().unwrap_or("0").parse().unwrap_or(0.0),
                    output_per_1k: p["completion"].as_str().unwrap_or("0").parse().unwrap_or(0.0),
                    currency: "USD".to_string(),
                }),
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
        let url = format!("{}/chat/completions", base_url.unwrap_or(self.default_base_url()));
        let body = self.build_request(request, api_key)?;
        
        let mut headers = HeaderMap::new();
        headers.insert("Authorization", HeaderValue::from_str(&format!("Bearer {}", api_key))?);
        headers.insert("HTTP-Referer", HeaderValue::from_str("https://tremox.app")?);
        headers.insert("X-Title", HeaderValue::from_str("Tremox Desktop")?);
        
        let client = reqwest::Client::new();
        let resp = client.post(&url).headers(headers).json(&body).send().await?;
        
        let data: serde_json::Value = resp.json().await?;
        self.parse_response(&data)
    }
    
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>> {
        let url = format!("{}/chat/completions", base_url.unwrap_or(self.default_base_url()));
        let body = self.build_request(request, api_key)?;
        
        let mut headers = HeaderMap::new();
        headers.insert("Authorization", HeaderValue::from_str(&format!("Bearer {}", api_key))?);
        headers.insert("HTTP-Referer", HeaderValue::from_str("https://tremox.app")?);
        headers.insert("X-Title", HeaderValue::from_str("Tremox Desktop")?);
        
        let client = reqwest::Client::new();
        let resp = client.post(&url).headers(headers).json(&body).send().await?;
        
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
        // Depends on the underlying model
        matches!(level, ReasoningLevel::Flash) || model.contains("o1") || model.contains("opus") || model.contains("sonnet")
    }
    
    fn get_reasoning_params(&self, model: &str, level: ReasoningLevel) -> Option<serde_json::Value> {
        self.inner.get_reasoning_params(model, level)
    }
    
    fn build_request(&self, request: ChatRequest, api_key: &str) -> Result<serde_json::Value> {
        self.inner.build_request(request, api_key)
    }
    
    fn parse_response(&self, body: &serde_json::Value) -> Result<ChatResponse> {
        self.inner.parse_response(body)
    }
    
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>> {
        self.inner.parse_chunk(line)
    }
}

fn parse_sse_stream(text: &str) -> Result<Vec<ChatChunk>> {
    let mut chunks = Vec::new();
    for line in text.lines() {
        if let Ok(Some(chunk)) = OpenRouterProvider::new().parse_chunk(line) {
            chunks.push(chunk);
        }
    }
    Ok(chunks)
}