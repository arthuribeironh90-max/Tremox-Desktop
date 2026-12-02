//! Conversations commands

use crate::database::{get_pool, repositories::ConversationRepository};
use crate::database::repositories::DbConversation;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use uuid::Uuid;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct CreateConversationRequest {
    pub title: Option<String>,
    pub model_identity: String,
    pub reasoning_level: String,
    pub project_path: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ConversationResponse {
    pub id: String,
    pub title: String,
    pub model_identity: String,
    pub reasoning_level: String,
    pub project_path: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
    pub message_count: i64,
    pub last_message_preview: Option<String>,
}

impl From<DbConversation> for ConversationResponse {
    fn from(c: DbConversation) -> Self {
        Self {
            id: c.id,
            title: c.title,
            model_identity: c.model_identity,
            reasoning_level: c.reasoning_level,
            project_path: c.project_path,
            created_at: c.created_at,
            updated_at: c.updated_at,
            message_count: c.message_count,
            last_message_preview: c.last_message_preview,
        }
    }
}

#[tauri::command]
pub async fn create_conversation(request: CreateConversationRequest, pool: State<'_, SqlitePool>) -> Result<ConversationResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ConversationRepository::new(pool_arc);
    
    let conv = DbConversation {
        id: Uuid::new_v4().to_string(),
        title: request.title.unwrap_or_else(|| "Nova conversa".to_string()),
        model_identity: request.model_identity,
        reasoning_level: request.reasoning_level,
        project_path: request.project_path,
        created_at: chrono::Utc::now().timestamp_millis(),
        updated_at: chrono::Utc::now().timestamp_millis(),
        message_count: 0,
        last_message_preview: None,
    };
    
    repo.create(&conv).await.map_err(|e| e.to_string())?;
    Ok(conv.into())
}

#[tauri::command]
pub async fn list_conversations(limit: Option<i64>, offset: Option<i64>, pool: State<'_, SqlitePool>) -> Result<Vec<ConversationResponse>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ConversationRepository::new(pool_arc);
    let conversations = repo.list(limit, offset).await.map_err(|e| e.to_string())?;
    Ok(conversations.into_iter().map(|c| c.into()).collect())
}

#[tauri::command]
pub async fn get_conversation(id: String, pool: State<'_, SqlitePool>) -> Result<ConversationResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ConversationRepository::new(pool_arc);
    let conv = repo.get(&id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Conversation not found".to_string())?;
    Ok(conv.into())
}

#[tauri::command]
pub async fn update_conversation(id: String, title: Option<String>, pool: State<'_, SqlitePool>) -> Result<ConversationResponse, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ConversationRepository::new(pool_arc);
    let mut conv = repo.get(&id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Conversation not found".to_string())?;
    
    if let Some(t) = title {
        conv.title = t;
    }
    conv.updated_at = chrono::Utc::now().timestamp_millis();
    
    repo.update(&conv).await.map_err(|e| e.to_string())?;
    Ok(conv.into())
}

#[tauri::command]
pub async fn delete_conversation(id: String, pool: State<'_, SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = ConversationRepository::new(pool_arc);
    repo.delete(&id).await.map_err(|e| e.to_string())
}