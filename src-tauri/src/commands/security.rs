//! Security commands - Credential management

use crate::security;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;

#[derive(Debug, Deserialize)]
pub struct StoreCredentialRequest {
    pub name: String,
    pub secret: String,
}

#[tauri::command]
pub async fn store_credential(request: StoreCredentialRequest) -> Result<(), String> {
    security::store_credential(&request.name, &request.secret)
        .map_err(|e| e.to_string())
}

#[derive(Debug, Serialize)]
pub struct GetCredentialResponse {
    pub secret: Option<String>,
}

#[tauri::command]
pub async fn get_credential(name: String) -> Result<GetCredentialResponse, String> {
    let secret = security::get_credential(&name)
        .map_err(|e| e.to_string())?;
    Ok(GetCredentialResponse { secret })
}

#[tauri::command]
pub async fn delete_credential(name: String) -> Result<(), String> {
    security::delete_credential(&name)
        .map_err(|e| e.to_string())
}

#[derive(Debug, Serialize)]
pub struct ListCredentialsResponse {
    pub credentials: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListCredentialsRequest {
    pub prefix: Option<String>,
}

#[tauri::command]
pub async fn list_credentials(request: ListCredentialsRequest) -> Result<ListCredentialsResponse, String> {
    let credentials = security::list_credentials(request.prefix.as_deref())
        .map_err(|e| e.to_string())?;
    Ok(ListCredentialsResponse { credentials })
}

#[tauri::command]
pub async fn validate_credential_access() -> Result<bool, String> {
    security::validate_access().map_err(|e| e.to_string())
}