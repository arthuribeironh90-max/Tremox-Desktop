//! Provider adapter trait and common types

use anyhow::Result;
use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;

/// Reasoning levels supported by providers
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ReasoningLevel {
    Flash,
    Light,
    Deep,
    Ultra,
    StudioMax,
}

impl std::fmt::Display for ReasoningLevel {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Flash => write!(f, "flash"),
            Self::Light => write!(f, "light"),
            Self::Deep => write!(f, "deep"),
            Self::Ultra => write!(f, "ultra"),
            Self::StudioMax => write!(f, "studiomax"),
        }
    }
}

/// Model information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub description: Option<String>,
    pub context_window: u32,
    pub max_output_tokens: u32,
    pub supports_reasoning: bool,
    pub reasoning_levels: Vec<ReasoningLevel>,
    pub pricing: Option<ModelPricing>,
    pub capabilities: Vec<ModelCapability>,
    pub is_deprecated: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelPricing {
    pub input_per_1k: f64,
    pub output_per_1k: f64,
    pub currency: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum ModelCapability {
    Chat,
    Completion,
    Vision,
    FunctionCalling,
    Reasoning,
    JsonMode,
    ParallelTools,
}

/// Chat request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatRequest {
    pub messages: Vec<ChatMessage>,
    pub model: String,
    pub reasoning_level: Option<ReasoningLevel>,
    pub temperature: Option<f32>,
    pub max_tokens: Option<u32>,
    pub stream: bool,
    pub tools: Option<Vec<Tool>>,
    pub tool_choice: Option<ToolChoice>,
    pub system_prompt: Option<String>,
}

/// Chat message
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: MessageRole,
    pub content: String,
    pub name: Option<String>,
    pub tool_calls: Option<Vec<ToolCall>>,
    pub tool_call_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum MessageRole {
    User,
    Assistant,
    System,
    Tool,
}

impl std::fmt::Display for MessageRole {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::User => write!(f, "user"),
            Self::Assistant => write!(f, "assistant"),
            Self::System => write!(f, "system"),
            Self::Tool => write!(f, "tool"),
        }
    }
}

/// Tool definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tool {
    pub r#type: String, // "function"
    pub function: ToolFunction,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolFunction {
    pub name: String,
    pub description: String,
    pub parameters: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ToolChoice {
    None,
    Auto,
    Required,
    Function { name: String },
}

/// Tool call
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolCall {
    pub id: String,
    pub r#type: String, // "function"
    pub function: ToolCallFunction,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolCallFunction {
    pub name: String,
    pub arguments: String,
}

/// Chat response (non-streaming)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatResponse {
    pub id: String,
    pub model: String,
    pub choices: Vec<ChatChoice>,
    pub usage: Option<Usage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatChoice {
    pub index: u32,
    pub message: ChatMessage,
    pub finish_reason: FinishReason,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FinishReason {
    Stop,
    Length,
    ToolCalls,
    ContentFilter,
    Error,
    Cancelled,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Usage {
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    pub total_tokens: u32,
}

/// Streaming chunk
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ChatChunk {
    pub id: String,
    pub model: String,
    pub choices: Vec<ChatChunkChoice>,
    pub usage: Option<Usage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatChunkChoice {
    pub index: u32,
    pub delta: ChatDelta,
    pub finish_reason: Option<FinishReason>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatDelta {
    pub role: Option<MessageRole>,
    pub content: Option<String>,
    pub reasoning: Option<String>,
    pub tool_calls: Option<Vec<ToolCall>>,
}

/// Provider name enum
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ProviderName {
    OpenAI,
    Anthropic,
    Gemini,
    Nim,
    OpenRouter,
    Groq,
    Cloudflare,
}

impl std::str::FromStr for ProviderName {
    type Err = anyhow::Error;
    
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.to_lowercase().as_str() {
            "openai" => Ok(Self::OpenAI),
            "anthropic" => Ok(Self::Anthropic),
            "gemini" => Ok(Self::Gemini),
            "nim" => Ok(Self::Nim),
            "openrouter" => Ok(Self::OpenRouter),
            "groq" => Ok(Self::Groq),
            "cloudflare" => Ok(Self::Cloudflare),
            _ => Err(anyhow::anyhow!("Unknown provider: {}", s)),
        }
    }
}

impl std::fmt::Display for ProviderName {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::OpenAI => write!(f, "openai"),
            Self::Anthropic => write!(f, "anthropic"),
            Self::Gemini => write!(f, "gemini"),
            Self::Nim => write!(f, "nim"),
            Self::OpenRouter => write!(f, "openrouter"),
            Self::Groq => write!(f, "groq"),
            Self::Cloudflare => write!(f, "cloudflare"),
        }
    }
}

/// Provider trait
#[async_trait]
pub trait AiProvider: Send + Sync {
    fn name(&self) -> &'static str;
    fn display_name(&self) -> &'static str;
    fn default_base_url(&self) -> &'static str;
    fn auth_header_name(&self) -> &'static str; // "Authorization" or "x-api-key" etc.
    fn auth_format(&self) -> AuthFormat; // Bearer, ApiKey, etc.
    
    /// Validate API key by making a test request
    async fn validate_key(&self, api_key: &str, base_url: Option<&str>) -> Result<()>;
    
    /// List available models
    async fn list_models(&self, api_key: &str, base_url: Option<&str>) -> Result<Vec<ModelInfo>>;
    
    /// Non-streaming chat completion
    async fn chat_completion(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<ChatResponse>;
    
    /// Streaming chat completion
    async fn chat_completion_stream(&self, request: ChatRequest, api_key: &str, base_url: Option<&str>) -> Result<Box<dyn futures::Stream<Item = Result<ChatChunk>> + Send + Unpin>>;
    
    /// Check if model supports reasoning level
    fn supports_reasoning(&self, model: &str, level: ReasoningLevel) -> bool;
    
    /// Get reasoning parameters for a model/level
    fn get_reasoning_params(&self, model: &str, level: ReasoningLevel) -> Option<serde_json::Value>;
    
    /// Build request body for chat completion
    fn build_request(&self, request: ChatRequest, api_key: &str) -> Result<serde_json::Value>;
    
    /// Parse response from provider
    fn parse_response(&self, body: &serde_json::Value) -> Result<ChatResponse>;
    
    /// Parse streaming chunk
    fn parse_chunk(&self, line: &str) -> Result<Option<ChatChunk>>;
}

/// Authentication format
#[derive(Debug, Clone, Copy)]
pub enum AuthFormat {
    Bearer,       // Authorization: Bearer <key>
    ApiKey,       // x-api-key: <key>
    GoogApiKey,   // x-goog-api-key: <key>
    Custom(&'static str), // Custom header name
}

/// Provider registry
pub struct ProviderRegistry {
    providers: HashMap<String, Arc<dyn AiProvider>>,
}

impl ProviderRegistry {
    pub fn new() -> Self {
        Self {
            providers: HashMap::new(),
        }
    }
    
    pub fn register(&mut self, provider: Box<dyn AiProvider>) {
        self.providers.insert(provider.name().to_string(), provider.into());
    }
    
    pub fn get(&self, name: &str) -> Option<Arc<dyn AiProvider>> {
        self.providers.get(name).cloned()
    }
    
    pub fn list(&self) -> Vec<&str> {
        self.providers.keys().map(|s| s.as_str()).collect()
    }
    
    pub fn detect_provider(&self, api_key: &str) -> Option<&str> {
        // Basic detection by key prefix
        if api_key.starts_with("sk-") && api_key.len() > 50 && !api_key.starts_with("sk-ant-") && !api_key.starts_with("sk-or-") {
            Some("openai")
        } else if api_key.starts_with("sk-ant-") {
            Some("anthropic")
        } else if api_key.starts_with("sk-or-") {
            Some("openrouter")
        } else if api_key.starts_with("gsk_") {
            Some("groq")
        } else if api_key.len() == 39 && api_key.chars().all(|c| c.is_alphanumeric() || c == '_' || c == '-') {
            Some("gemini")
        } else {
            None
        }
    }
}

impl Default for ProviderRegistry {
    fn default() -> Self {
        Self::new()
    }
}