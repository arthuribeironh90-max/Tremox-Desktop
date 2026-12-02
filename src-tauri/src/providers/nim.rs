//! NVIDIA NIM provider implementation (OpenAI-compatible)

use super::adapter::*;
use super::openai::OpenAIProvider;
use anyhow::Result;
use async_trait::async_trait;

pub struct NimProvider {
    inner: OpenAIProvider,
}

impl NimProvider {
    pub fn new() -> Self {
        Self {
            inner: OpenAIProvider::new(),
        }
    }
}

impl Default for NimProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for NimProvider {
    fn name(&self) -> &'static str {
        "nim"
    }
    
    fn display_name(&self) -> &'static str {
        "NVIDIA NIM"
    }
    
    fn default_base_url(&self) -> &'static str {
        "https://integrate.api.nvidia.com/v1"
    }
    
    fn auth_header_name(&self) -> &'static str {
        "Authorization"
    }
    
    fn auth_format(&self) -> AuthFormat {
        AuthFormat::Bearer
    }
    
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()> {
        self.inner.validate_key(api_key, base_url.or(Some(self.default_base_url()))).await
    }
    
    async fn list_models(&self, api_key: &str, base_url: Option<&str>) -> Result<Vec<ModelInfo>> {
        self.inner.list_models(api_key, base_url.or(Some(self.default_base_url()))).await
    }
    
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse> {
        self.inner.chat_completion(request, api_key, base_url.or(Some(self.default_base_url()))).await
    }
    
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>> {
        self.inner.chat_completion_stream(request, api_key, base_url.or(Some(self.default_base_url()))).await
    }
    
    fn supports_reasoning(&self, model: &str, level: ReasoningLevel) -> bool {
        // NIM models generally don't support reasoning
        matches!(level, ReasoningLevel::Flash)
    }
    
    fn get_reasoning_params(&self, _model: &str, _level: ReasoningLevel) -> Option<serde_json::Value> {
        None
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