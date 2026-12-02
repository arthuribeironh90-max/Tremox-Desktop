//! Providers module - AI provider adapters

pub mod adapter;
pub mod openai;
pub mod anthropic;
pub mod gemini;
pub mod nim;
pub mod openrouter;
pub mod groq;
pub mod cloudflare;

use adapter::{AiProvider, ProviderRegistry};
use anyhow::Result;
use async_trait::async_trait;

pub use adapter::{ModelInfo, ChatRequest, ChatResponse, ChatChunk, ChatMessage, ReasoningLevel, ToolCall, MessageRole, ProviderName, Tool, ToolChoice, ToolFunction};
pub use openai::OpenAIProvider;
pub use anthropic::AnthropicProvider;
pub use gemini::GeminiProvider;
pub use nim::NimProvider;
pub use openrouter::OpenRouterProvider;
pub use groq::GroqProvider;
pub use cloudflare::CloudflareProvider;

/// Initialize the provider registry with all available providers
pub fn init_registry() -> ProviderRegistry {
    let mut registry = ProviderRegistry::new();
    
    registry.register(Box::new(OpenAIProvider::new()));
    registry.register(Box::new(AnthropicProvider::new()));
    registry.register(Box::new(GeminiProvider::new()));
    registry.register(Box::new(NimProvider::new()));
    registry.register(Box::new(OpenRouterProvider::new()));
    registry.register(Box::new(GroqProvider::new()));
    registry.register(Box::new(CloudflareProvider::new()));
    
    registry
}