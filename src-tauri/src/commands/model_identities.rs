//! Model Identities commands (Vex, Modus, Nyx)

use crate::database::{get_pool, repositories::{ModelIdentityRepository, ProviderRepository}};
use crate::database::repositories::DbModelIdentity;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use std::sync::Arc;

#[derive(Debug, Serialize, Deserialize)]
pub struct ModelIdentityConfig {
    pub identity: String,
    pub provider_id: String,
    pub model_id: String,
    pub reasoning_level: String,
}

#[derive(Debug, Serialize)]
pub struct ModelIdentityResponse {
    pub vex: Option<ModelIdentityConfig>,
    pub modus: Option<ModelIdentityConfig>,
    pub nyx: Option<ModelIdentityConfig>,
}

#[tauri::command]
pub async fn get_model_identities(pool: State<'_, SqlitePool>) -> Result<ModelIdentityResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ModelIdentityRepository::new(pool_arc.clone());
    let provider_repo = ProviderRepository::new(pool_arc);
    
    let identities = repo.list_all().await.map_err(|e| e.to_string())?;
    
    let mut vex = None;
    let mut modus = None;
    let mut nyx = None;
    
    for id in identities {
        let provider = provider_repo.get(&id.provider_id).await.ok().flatten();
        let config = ModelIdentityConfig {
            identity: id.identity.clone(),
            provider_id: id.provider_id,
            model_id: id.model_id,
            reasoning_level: id.reasoning_level,
        };
        
        match id.identity.as_str() {
            "vex" => vex = Some(config),
            "modus" => modus = Some(config),
            "nyx" => nyx = Some(config),
            _ => {}
        }
    }
    
    Ok(ModelIdentityResponse { vex, modus, nyx })
}

#[tauri::command]
pub async fn set_model_identity(
    identity: String,
    provider_id: String,
    model_id: String,
    reasoning_level: String,
    pool: State<'_, SqlitePool>
) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ModelIdentityRepository::new(pool_arc.clone());
    let provider_repo = ProviderRepository::new(pool_arc);
    
    // Validate provider exists
    provider_repo.get(&provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    let db_identity = DbModelIdentity {
        identity,
        provider_id,
        model_id,
        reasoning_level,
        updated_at: chrono::Utc::now().timestamp_millis(),
    };
    
    repo.set(&db_identity).await.map_err(|e| e.to_string())
}