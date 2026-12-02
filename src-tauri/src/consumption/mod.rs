//! Consumption module - Nexos/Exos tracking

use crate::database::{get_pool, repositories::{NexosConsumptionRepository, NexosRatesRepository}};
use crate::database::repositories::DbNexosConsumption;
use crate::security;
use crate::providers::init_registry;
use anyhow::Result;
use sqlx::SqlitePool;
use uuid::Uuid;
use std::sync::Arc;

/// Record Nexos consumption for a chat interaction
pub async fn record_nexos_consumption(
    pool: &Arc<SqlitePool>,
    conversation_id: Option<String>,
    message_id: Option<String>,
    model_identity: &str,
    model_name: &str,
    provider_name: &str,
    tokens_input: u32,
    tokens_output: u32,
) -> Result<()> {
    // Get rate for this model/provider
    let rates_repo = NexosRatesRepository::new(pool.clone());
    let rate = rates_repo.get(provider_name, model_name).await?;
    
    let (input_cost, output_cost) = if let Some(r) = rate {
        (r.input_cost_per_1k, r.output_cost_per_1k)
    } else {
        (0.0, 0.0)
    };
    
    let cost = (tokens_input as f64 / 1000.0) * input_cost + (tokens_output as f64 / 1000.0) * output_cost;
    
    let consumption = DbNexosConsumption {
        id: Uuid::new_v4().to_string(),
        conversation_id,
        message_id,
        model_identity: model_identity.to_string(),
        model_name: model_name.to_string(),
        provider_name: provider_name.to_string(),
        tokens_input: tokens_input as i64,
        tokens_output: tokens_output as i64,
        cost,
        timestamp: chrono::Utc::now().timestamp_millis(),
    };
    
    let repo = NexosConsumptionRepository::new(pool.clone());
    repo.record(&consumption).await
}

/// Calculate cost based on tokens and rate
pub fn calculate_cost(tokens_input: u32, tokens_output: u32, input_cost_per_1k: f64, output_cost_per_1k: f64) -> f64 {
    (tokens_input as f64 / 1000.0) * input_cost_per_1k + (tokens_output as f64 / 1000.0) * output_cost_per_1k
}

/// Get default rates for a provider (fallback when not configured)
pub fn get_default_rates(provider: &str, model: &str) -> Option<(f64, f64)> {
    // These are approximate rates as of 2024 - should be configured by user
    match provider {
        "openai" => {
            if model.contains("gpt-4o-mini") { Some((0.15, 0.60)) }
            else if model.contains("gpt-4o") { Some((2.50, 10.00)) }
            else if model.contains("gpt-4-turbo") { Some((10.00, 30.00)) }
            else if model.contains("gpt-4") { Some((30.00, 60.00)) }
            else if model.contains("gpt-3.5") { Some((0.50, 1.50)) }
            else if model.contains("o1-preview") { Some((15.00, 60.00)) }
            else if model.contains("o1-mini") { Some((3.00, 12.00)) }
            else if model.contains("o3-mini") { Some((1.10, 4.40)) }
            else { None }
        }
        "anthropic" => {
            if model.contains("haiku") { Some((0.25, 1.25)) }
            else if model.contains("sonnet") { Some((3.00, 15.00)) }
            else if model.contains("opus") { Some((15.00, 75.00)) }
            else { None }
        }
        "gemini" => {
            if model.contains("1.5-pro") { Some((1.25, 5.00)) }
            else if model.contains("1.5-flash") { Some((0.075, 0.30)) }
            else if model.contains("2.0") { Some((0.50, 2.00)) }
            else { None }
        }
        "openrouter" => None, // Varies by model
        "groq" => None, // Free tier
        "nim" => None, // Varies
        "cloudflare" => None, // Free tier
        _ => None,
    }
}