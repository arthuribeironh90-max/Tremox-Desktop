//! Models module - Model identity management

use crate::database::repositories::{ModelIdentityRepository, ProviderRepository};
use crate::database::repositories::{DbModelIdentity, DbProvider};
use anyhow::Result;
use sqlx::SqlitePool;
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct ModelIdentityConfig {
    pub identity: String, // vex, modus, nyx
    pub provider_id: String,
    pub model_id: String,
    pub reasoning_level: String,
    pub provider_name: String,
    pub provider_display_name: String,
}

pub async fn get_all_model_identities(pool: &Arc<SqlitePool>) -> Result<Vec<ModelIdentityConfig>> {
    let model_repo = ModelIdentityRepository::new(pool.clone());
    let provider_repo = ProviderRepository::new(pool.clone());
    
    let identities = model_repo.list_all().await?;
    let mut result = Vec::new();
    
    for id in identities {
        let provider = provider_repo.get(&id.provider_id).await?.ok_or_else(|| anyhow::anyhow!("Provider not found"))?;
        result.push(ModelIdentityConfig {
            identity: id.identity,
            provider_id: id.provider_id,
            model_id: id.model_id,
            reasoning_level: id.reasoning_level,
            provider_name: provider.name,
            provider_display_name: provider.display_name,
        });
    }
    
    Ok(result)
}

pub async fn set_model_identity(
    pool: &Arc<SqlitePool>,
    identity: &str,
    provider_id: &str,
    model_id: &str,
    reasoning_level: &str,
) -> Result<()> {
    let repo = ModelIdentityRepository::new(pool.clone());
    let provider_repo = ProviderRepository::new(pool.clone());
    
    // Validate provider exists
    provider_repo.get(provider_id).await?
        .ok_or_else(|| anyhow::anyhow!("Provider not found"))?;
    
    let db_identity = DbModelIdentity {
        identity: identity.to_string(),
        provider_id: provider_id.to_string(),
        model_id: model_id.to_string(),
        reasoning_level: reasoning_level.to_string(),
        updated_at: chrono::Utc::now().timestamp_millis(),
    };
    
    repo.set(&db_identity).await
}