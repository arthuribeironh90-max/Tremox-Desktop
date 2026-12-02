//! Settings commands

use crate::database::{get_pool, repositories::SettingsRepository};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use tauri::State;
use sqlx::SqlitePool;
use std::sync::Arc;

//! Settings commands

use crate::database::{get_pool, repositories::SettingsRepository};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use tauri::State;
use sqlx::SqlitePool;
use std::sync::Arc;

#[derive(Debug, Serialize, Deserialize)]
pub struct SettingsResponse {
    pub settings: HashMap<String, String>,
}

#[tauri::command]
pub async fn get_all_settings(pool: State<'_, sqlx::SqlitePool>) -> Result<SettingsResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = SettingsRepository::new(pool_arc);
    let settings = repo.get_all().await.map_err(|e| e.to_string())?;
    let map: HashMap<String, String> = settings.into_iter().map(|s| (s.key, s.value)).collect();
    Ok(SettingsResponse { settings: map })
}

#[tauri::command]
pub async fn get_setting(key: String, pool: State<'_, sqlx::SqlitePool>) -> Result<String, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = SettingsRepository::new(pool_arc);
    repo.get(&key).await.map_err(|e| e.to_string())?.ok_or_else(|| "Setting not found".to_string())
}

#[tauri::command]
pub async fn set_setting(key: String, value: String, pool: State<'_, sqlx::SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = SettingsRepository::new(pool_arc);
    repo.set(&key, &value).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_all_settings(settings: HashMap<String, String>, pool: State<'_, sqlx::SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = SettingsRepository::new(pool_arc);
    let vec: Vec<(&str, &str)> = settings.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
    repo.set_all(vec).await.map_err(|e| e.to_string())
}