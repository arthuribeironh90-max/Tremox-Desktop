//! Providers commands

use crate::database::{get_pool, repositories::ProviderRepository};
use crate::database::repositories::DbProvider;
use crate::security;
use crate::providers::{init_registry, ProviderName};
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use uuid::Uuid;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct AddProviderRequest {
    pub name: String,
    pub api_key: String,
    pub base_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AddProviderResponse {
    pub provider_id: String,
    pub provider: ProviderInfo,
}

#[derive(Debug, Serialize)]
pub struct ProviderInfo {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub description: String,
    pub base_url: Option<String>,
    pub is_active: bool,
    pub models_count: usize,
}

#[derive(Debug, Serialize)]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub context_window: u32,
    pub max_output_tokens: u32,
    pub supports_reasoning: bool,
}

#[tauri::command]
pub async fn add_provider(request: AddProviderRequest, pool: State<'_, SqlitePool>) -> Result<AddProviderResponse, String> {
    // Validate provider name
    let provider_name: ProviderName = request.name.parse()
        .map_err(|_| format!("Unknown provider: {}", request.name))?;
    
    // Validate API key by testing connection
    let registry = init_registry();
    let provider = registry.get(&request.name)
        .ok_or_else(|| format!("Provider not found: {}", request.name))?;
    
    provider.validate_key(&request.api_key, request.base_url.as_deref()).await
        .map_err(|e| format!("Validation failed: {}", e))?;
    
    // Store API key securely
    let credential_name = format!("{}_{}", request.name, Uuid::new_v4());
    security::store_credential(&credential_name, &request.api_key)
        .map_err(|e| format!("Failed to store credential: {}", e))?;
    
    // Create provider record
    let provider_id = Uuid::new_v4().to_string();
    let db_provider = DbProvider {
        id: provider_id.clone(),
        name: request.name.clone(),
        display_name: provider.display_name().to_string(),
        api_key_credential_name: credential_name,
        base_url: request.base_url,
        is_active: 1,
        models_cache: None,
        last_validated_at: Some(chrono::Utc::now().timestamp_millis()),
        created_at: chrono::Utc::now().timestamp_millis(),
    };
    
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ProviderRepository::new(pool_arc.clone());
    repo.create(&db_provider).await.map_err(|e| e.to_string())?;
    
    // Fetch models
    let models = provider.list_models(&request.api_key, db_provider.base_url.as_deref()).await
        .map_err(|e| format!("Failed to list models: {}", e))?;
    
    // Update provider with models cache
    let mut updated = db_provider;
    updated.models_cache = Some(serde_json::to_string(&models).unwrap());
    repo.update(&updated).await.map_err(|e| e.to_string())?;
    
    Ok(AddProviderResponse {
        provider_id: provider_id.clone(),
        provider: ProviderInfo {
            id: provider_id,
            name: request.name,
            display_name: provider.display_name().to_string(),
            description: format!("{} provider", provider.display_name()),
            base_url: updated.base_url,
            is_active: true,
            models_count: models.len(),
        },
    })
}

#[tauri::command]
pub async fn remove_provider(provider_id: String, pool: State<'_, SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ProviderRepository::new(pool_arc.clone());
    let provider = repo.get(&provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    // Delete credential
    security::delete_credential(&provider.api_key_credential_name)
        .map_err(|e| format!("Failed to delete credential: {}", e))?;
    
    // Delete provider
    repo.delete(&provider_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn validate_provider(provider_id: String, pool: State<'_, SqlitePool>) -> Result<bool, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ProviderRepository::new(pool_arc.clone());
    let provider = repo.get(&provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    // Get API key
    let api_key = security::get_credential(&provider.api_key_credential_name)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Credential not found".to_string())?;
    
    // Validate
    let registry = init_registry();
    let provider_adapter = registry.get(&provider.name)
        .ok_or_else(|| "Provider adapter not found".to_string())?;
    
    provider_adapter.validate_key(&api_key, provider.base_url.as_deref()).await
        .map_err(|e| format!("Validation failed: {}", e))?;
    
    // Update last validated
    let mut updated = provider;
    updated.last_validated_at = Some(chrono::Utc::now().timestamp_millis());
    let pool_arc2 = Arc::new(pool.inner().clone());
    let repo2 = ProviderRepository::new(pool_arc2);
    repo2.update(&updated).await.map_err(|e| e.to_string())?;
    
    Ok(true)
}

#[tauri::command]
pub async fn list_provider_models(provider_id: String, pool: State<'_, SqlitePool>) -> Result<Vec<ModelInfo>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ProviderRepository::new(pool_arc.clone());
    let provider = repo.get(&provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    // Get API key
    let api_key = security::get_credential(&provider.api_key_credential_name)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Credential not found".to_string())?;
    
    // Get models from cache or fetch
    if let Some(cache) = provider.models_cache {
        let models: Vec<crate::providers::ModelInfo> = serde_json::from_str(&cache)
            .map_err(|e| e.to_string())?;
        return Ok(models.into_iter().map(|m| ModelInfo {
            id: m.id,
            name: m.name,
            display_name: m.display_name,
            context_window: m.context_window,
            max_output_tokens: m.max_output_tokens,
            supports_reasoning: m.supports_reasoning,
        }).collect());
    }
    
    // Fetch fresh
    let registry = init_registry();
    let provider_adapter = registry.get(&provider.name)
        .ok_or_else(|| "Provider adapter not found".to_string())?;
    
    let models = provider_adapter.list_models(&api_key, provider.base_url.as_deref()).await
        .map_err(|e| format!("Failed to list models: {}", e))?;
    
    Ok(models.into_iter().map(|m| ModelInfo {
        id: m.id,
        name: m.name,
        display_name: m.display_name,
        context_window: m.context_window,
        max_output_tokens: m.max_output_tokens,
        supports_reasoning: m.supports_reasoning,
    }).collect())
}

#[tauri::command]
pub async fn list_active_providers(pool: State<'_, SqlitePool>) -> Result<Vec<ProviderInfo>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ProviderRepository::new(pool_arc);
    let providers = repo.list_active().await.map_err(|e| e.to_string())?;
    
    Ok(providers.into_iter().map(|p| {
        let display_name = p.display_name.clone();
        ProviderInfo {
            id: p.id,
            name: p.name,
            display_name: display_name.clone(),
            description: format!("{} provider", display_name),
            base_url: p.base_url,
            is_active: p.is_active == 1,
            models_count: p.models_cache.as_ref().map(|c| {
                serde_json::from_str::<Vec<crate::providers::ModelInfo>>(c).unwrap_or_default().len()
            }).unwrap_or(0),
        }
    }).collect())
}