//! Consumption commands (Nexos/Exos)

use crate::database::{get_pool, repositories::{NexosConsumptionRepository, ExosConsumptionRepository, NexosRatesRepository, SettingsRepository}};
use crate::database::repositories::{DbNexosConsumption, DbExosConsumption, DbNexosRate, DbSetting};
use crate::providers::init_registry;
use crate::security;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::{SqlitePool, Pool, Sqlite};
use uuid::Uuid;
use std::sync::Arc;
use std::collections::HashMap;

#[derive(Debug, Serialize)]
pub struct NexosSummaryResponse {
    pub total_balance: f64,
    pub total_spent: f64,
    pub remaining_balance: f64,
    pub by_model: HashMap<String, ModelUsage>,
    pub by_provider: HashMap<String, ProviderUsage>,
    pub recent_history: Vec<NexosHistoryItem>,
}

#[derive(Debug, Serialize)]
pub struct ModelUsage {
    pub spent: f64,
    pub tokens: u64,
    pub calls: u64,
}

#[derive(Debug, Serialize)]
pub struct ProviderUsage {
    pub spent: f64,
    pub tokens: u64,
    pub calls: u64,
}

#[derive(Debug, Serialize)]
pub struct NexosHistoryItem {
    pub id: String,
    pub model_identity: String,
    pub model_name: String,
    pub provider_name: String,
    pub tokens_input: u64,
    pub tokens_output: u64,
    pub cost: f64,
    pub timestamp: i64,
}

#[tauri::command]
pub async fn get_nexos_summary(pool: State<'_, SqlitePool>) -> Result<NexosSummaryResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = NexosConsumptionRepository::new(pool_arc);
    let consumptions = repo.get_summary().await.map_err(|e| e.to_string())?;
    
    // Get initial balance from settings
        let pool_arc = Arc::new(pool.inner().clone());
        let settings_repo = SettingsRepository::new(pool_arc);
    let initial_balance_str = settings_repo.get("nexos_initial_balance").await.ok().flatten();
    let initial_balance = initial_balance_str.and_then(|s| s.parse().ok()).unwrap_or(10.0); // Default $10
    
    let mut total_spent = 0.0;
    let mut by_model: HashMap<String, ModelUsage> = HashMap::new();
    let mut by_provider: HashMap<String, ProviderUsage> = HashMap::new();
    
    for c in &consumptions {
        total_spent += c.cost;
        
        let model_key = format!("{} ({})", c.model_name, c.provider_name);
        by_model.entry(model_key.clone()).or_insert(ModelUsage { spent: 0.0, tokens: 0, calls: 0 });
        if let Some(m) = by_model.get_mut(&model_key) {
            m.spent += c.cost;
            m.tokens += (c.tokens_input + c.tokens_output) as u64;
            m.calls += 1;
        }
        
        by_provider.entry(c.provider_name.clone()).or_insert(ProviderUsage { spent: 0.0, tokens: 0, calls: 0 });
        if let Some(p) = by_provider.get_mut(&c.provider_name) {
            p.spent += c.cost;
            p.tokens += (c.tokens_input + c.tokens_output) as u64;
            p.calls += 1;
        }
    }
    
    let recent_history: Vec<NexosHistoryItem> = consumptions.iter().take(50).map(|c| NexosHistoryItem {
        id: c.id.clone(),
        model_identity: c.model_identity.clone(),
        model_name: c.model_name.clone(),
        provider_name: c.provider_name.clone(),
        tokens_input: c.tokens_input as u64,
        tokens_output: c.tokens_output as u64,
        cost: c.cost,
        timestamp: c.timestamp,
    }).collect();
    
    Ok(NexosSummaryResponse {
        total_balance: initial_balance,
        total_spent,
        remaining_balance: initial_balance - total_spent,
        by_model,
        by_provider,
        recent_history,
    })
}

#[tauri::command]
pub async fn get_exos_status(pool: State<'_, SqlitePool>) -> Result<Vec<ExosStatusResponse>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ExosConsumptionRepository::new(pool_arc);
    let statuses = repo.get_all().await.map_err(|e| e.to_string())?;
    
    Ok(statuses.into_iter().map(|s| ExosStatusResponse {
        provider_name: s.provider_name,
        balance_available: s.balance_available,
        balance_used: s.balance_used,
        limit_total: s.limit_total,
        percentage_used: s.percentage_used,
        last_checked_at: s.last_checked_at,
        error: s.error,
    }).collect())
}

#[derive(Debug, Serialize)]
pub struct ExosStatusResponse {
    pub provider_name: String,
    pub balance_available: Option<f64>,
    pub balance_used: Option<f64>,
    pub limit_total: Option<f64>,
    pub percentage_used: Option<f64>,
    pub last_checked_at: i64,
    pub error: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RecordNexosConsumptionRequest {
    pub conversation_id: Option<String>,
    pub message_id: Option<String>,
    pub model_identity: String,
    pub model_name: String,
    pub provider_name: String,
    pub tokens_input: u32,
    pub tokens_output: u32,
}

#[tauri::command]
pub async fn record_nexos_consumption(
    request: RecordNexosConsumptionRequest,
    pool: State<'_, SqlitePool>
) -> Result<(), String> {
    // Get rate for this model/provider
    let pool_arc = Arc::new(pool.inner().clone());
    let rates_repo = NexosRatesRepository::new(pool_arc);
    let rate = rates_repo.get(&request.provider_name, &request.model_name).await.map_err(|e| e.to_string())?;
    
    let (input_cost, output_cost) = if let Some(r) = rate {
        (r.input_cost_per_1k, r.output_cost_per_1k)
    } else {
        // Default fallback rates (will be 0 if not configured)
        (0.0, 0.0)
    };
    
    let cost = (request.tokens_input as f64 / 1000.0) * input_cost + (request.tokens_output as f64 / 1000.0) * output_cost;
    
    let consumption = DbNexosConsumption {
        id: Uuid::new_v4().to_string(),
        conversation_id: request.conversation_id,
        message_id: request.message_id,
        model_identity: request.model_identity,
        model_name: request.model_name,
        provider_name: request.provider_name,
        tokens_input: request.tokens_input as i64,
        tokens_output: request.tokens_output as i64,
        cost,
        timestamp: chrono::Utc::now().timestamp_millis(),
    };
    
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = NexosConsumptionRepository::new(pool_arc);
    repo.record(&consumption).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn refresh_exos_provider(
    provider_name: String,
    pool: State<'_, SqlitePool>
) -> Result<ExosStatusResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let provider_repo = crate::database::repositories::ProviderRepository::new(pool_arc);
    let provider = provider_repo.get_by_name(&provider_name).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    let api_key = security::get_credential(&provider.api_key_credential_name)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "API key not found".to_string())?;
    
    let (balance_available, balance_used, limit_total, percentage_used, raw_response, error) = 
        fetch_exos_balance(&provider.name, &api_key, provider.base_url.as_deref()).await;
    
    let status = DbExosConsumption {
        id: Uuid::new_v4().to_string(),
        provider_name: provider.name.clone(),
        balance_available,
        balance_used,
        limit_total,
        percentage_used,
        last_checked_at: chrono::Utc::now().timestamp_millis(),
        raw_response: raw_response.clone(),
        error: error.clone(),
    };
    
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ExosConsumptionRepository::new(pool_arc);
    repo.upsert(&status).await.map_err(|e| e.to_string())?;
    
    Ok(ExosStatusResponse {
        provider_name: provider.name,
        balance_available,
        balance_used,
        limit_total,
        percentage_used,
        last_checked_at: status.last_checked_at,
        error,
    })
}

async fn fetch_exos_balance(provider_name: &str, api_key: &str, base_url: Option<&str>) 
    -> (Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<String>, Option<String>) {
    
    let client = reqwest::Client::new();
    
    match provider_name {
        "openai" => {
            let url = format!("{}/dashboard/billing/usage", base_url.unwrap_or("https://api.openai.com/v1"));
            // OpenAI billing API requires organization-level access
            // This is a placeholder - real implementation would use the billing API
            (None, None, None, None, None, Some("OpenAI billing API requires organization access".to_string()))
        }
        "anthropic" => {
            let url = format!("{}/v1/organizations/me/usage", base_url.unwrap_or("https://api.anthropic.com"));
            // Similar - requires organization access
            (None, None, None, None, None, Some("Anthropic billing API requires organization access".to_string()))
        }
        "gemini" => {
            // Google Cloud Billing API
            (None, None, None, None, None, Some("Google Cloud Billing API not implemented".to_string()))
        }
        "openrouter" => {
            let url = format!("{}/api/v1/auth/key", base_url.unwrap_or("https://openrouter.ai/api/v1"));
            let resp = client.get(&url)
                .header("Authorization", format!("Bearer {}", api_key))
                .send().await;
            
            match resp {
                Ok(r) if r.status().is_success() => {
                    let data: serde_json::Value = r.json().await.unwrap_or_default();
                    let balance = data["data"]["balance"].as_f64();
                    let limit = data["data"]["limit"].as_f64();
                    let used = limit.zip(balance).map(|(l, b)| l - b);
                    let pct = limit.zip(used).map(|(l, u)| (u / l) * 100.0);
                    (balance, used, limit, pct, Some(data.to_string()), None)
                }
                Ok(r) => {
                    let err = r.text().await.unwrap_or_default();
                    (None, None, None, None, None, Some(err))
                }
                Err(e) => (None, None, None, None, None, Some(e.to_string())),
            }
        }
        "groq" => {
            let url = format!("{}/api/usage", base_url.unwrap_or("https://api.groq.com/openai/v1"));
            // Groq usage endpoint
            (None, None, None, None, None, Some("Groq usage API not implemented".to_string()))
        }
        "nim" | "cloudflare" => {
            (None, None, None, None, None, Some(format!("{} does not provide public billing API", provider_name)))
        }
        _ => (None, None, None, None, None, Some("Unknown provider".to_string())),
    }
}

#[derive(Debug, Serialize)]
pub struct NexosRateResponse {
    pub id: String,
    pub provider_name: String,
    pub model_name: String,
    pub input_cost_per_1k: f64,
    pub output_cost_per_1k: f64,
    pub currency: String,
    pub updated_at: i64,
}

#[tauri::command]
pub async fn get_nexos_rates(pool: State<'_, SqlitePool>) -> Result<Vec<NexosRateResponse>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = NexosRatesRepository::new(pool_arc);
    let rates = repo.list().await.map_err(|e| e.to_string())?;
    
    Ok(rates.into_iter().map(|r| NexosRateResponse {
        id: r.id,
        provider_name: r.provider_name,
        model_name: r.model_name,
        input_cost_per_1k: r.input_cost_per_1k,
        output_cost_per_1k: r.output_cost_per_1k,
        currency: r.currency,
        updated_at: r.updated_at,
    }).collect())
}

#[derive(Debug, Deserialize)]
pub struct SetNexosRateRequest {
    pub provider_name: String,
    pub model_name: String,
    pub input_cost_per_1k: f64,
    pub output_cost_per_1k: f64,
    pub currency: Option<String>,
}

#[tauri::command]
pub async fn set_nexos_rate(
    request: SetNexosRateRequest,
    pool: State<'_, SqlitePool>
) -> Result<NexosRateResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = NexosRatesRepository::new(pool_arc);
    let rate = DbNexosRate {
        id: Uuid::new_v4().to_string(),
        provider_name: request.provider_name,
        model_name: request.model_name,
        input_cost_per_1k: request.input_cost_per_1k,
        output_cost_per_1k: request.output_cost_per_1k,
        currency: request.currency.unwrap_or_else(|| "USD".to_string()),
        updated_at: chrono::Utc::now().timestamp_millis(),
    };
    
    repo.set(&rate).await.map_err(|e| e.to_string())?;
    
    Ok(NexosRateResponse {
        id: rate.id,
        provider_name: rate.provider_name,
        model_name: rate.model_name,
        input_cost_per_1k: rate.input_cost_per_1k,
        output_cost_per_1k: rate.output_cost_per_1k,
        currency: rate.currency,
        updated_at: rate.updated_at,
    })
}

#[tauri::command]
pub async fn delete_nexos_rate(rate_id: String, pool: State<'_, SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = NexosRatesRepository::new(pool_arc);
    repo.delete(&rate_id).await.map_err(|e| e.to_string())
}