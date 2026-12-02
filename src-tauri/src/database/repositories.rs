//! Database repositories for all entities

use anyhow::Result;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool, Row};
use uuid::Uuid;
use std::sync::Arc;

// ============================================
// TYPES
// ============================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbConversation {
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

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbMessage {
    pub id: String,
    pub conversation_id: String,
    pub role: String,
    pub content: String,
    pub reasoning: Option<String>,
    pub model_used: Option<String>,
    pub provider_used: Option<String>,
    pub tokens_input: Option<i64>,
    pub tokens_output: Option<i64>,
    pub cost_nexos: Option<f64>,
    pub cost_exos_provider: Option<String>,
    pub cost_exos_amount: Option<f64>,
    pub created_at: i64,
    pub is_streaming: i64,
    pub tool_calls: Option<String>,
    pub tool_call_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbProvider {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub api_key_credential_name: String,
    pub base_url: Option<String>,
    pub is_active: i64,
    pub models_cache: Option<String>,
    pub last_validated_at: Option<i64>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbModelIdentity {
    pub identity: String,
    pub provider_id: String,
    pub model_id: String,
    pub reasoning_level: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbRecentProject {
    pub id: String,
    pub path: String,
    pub name: String,
    pub language: Option<String>,
    pub framework: Option<String>,
    pub git_enabled: i64,
    pub last_opened_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbNexosConsumption {
    pub id: String,
    pub conversation_id: Option<String>,
    pub message_id: Option<String>,
    pub model_identity: String,
    pub model_name: String,
    pub provider_name: String,
    pub tokens_input: i64,
    pub tokens_output: i64,
    pub cost: f64,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbExosConsumption {
    pub id: String,
    pub provider_name: String,
    pub balance_available: Option<f64>,
    pub balance_used: Option<f64>,
    pub limit_total: Option<f64>,
    pub percentage_used: Option<f64>,
    pub last_checked_at: i64,
    pub raw_response: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbNexosRate {
    pub id: String,
    pub provider_name: String,
    pub model_name: String,
    pub input_cost_per_1k: f64,
    pub output_cost_per_1k: f64,
    pub currency: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DbSetting {
    pub key: String,
    pub value: String,
    pub updated_at: i64,
}

// ============================================
// REPOSITORY TRAIT
// ============================================

pub trait Repository<T> {
    async fn create(&self, item: &T) -> Result<()>;
    async fn get(&self, id: &str) -> Result<Option<T>>;
    async fn update(&self, item: &T) -> Result<()>;
    async fn delete(&self, id: &str) -> Result<()>;
    async fn list(&self, limit: Option<i64>, offset: Option<i64>) -> Result<Vec<T>>;
}

// ============================================
// CONVERSATION REPOSITORY
// ============================================

pub struct ConversationRepository {
    pool: Arc<SqlitePool>,
}

impl ConversationRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn create(&self, conv: &DbConversation) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO conversations (id, title, model_identity, reasoning_level, project_path, created_at, updated_at, message_count, last_message_preview)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
            conv.id,
            conv.title,
            conv.model_identity,
            conv.reasoning_level,
            conv.project_path,
            conv.created_at,
            conv.updated_at,
            conv.message_count,
            conv.last_message_preview
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get(&self, id: &str) -> Result<Option<DbConversation>> {
        let row = sqlx::query_as!(
            DbConversation,
            "SELECT * FROM conversations WHERE id = ?",
            id
        )
        .fetch_optional(&*self.pool)
        .await?;
        Ok(row)
    }

    pub async fn update(&self, conv: &DbConversation) -> Result<()> {
        sqlx::query!(
            r#"
            UPDATE conversations 
            SET title = ?, model_identity = ?, reasoning_level = ?, project_path = ?, 
                updated_at = ?, message_count = ?, last_message_preview = ?
            WHERE id = ?
            "#,
            conv.title,
            conv.model_identity,
            conv.reasoning_level,
            conv.project_path,
            conv.updated_at,
            conv.message_count,
            conv.last_message_preview,
            conv.id
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete(&self, id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM conversations WHERE id = ?", id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    pub async fn list(&self, limit: Option<i64>, offset: Option<i64>) -> Result<Vec<DbConversation>> {
        let limit = limit.unwrap_or(50);
        let offset = offset.unwrap_or(0);
        
        let rows = sqlx::query_as!(
            DbConversation,
            "SELECT * FROM conversations ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            limit,
            offset
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn increment_message_count(&self, id: &str, preview: &str) -> Result<()> {
        let now = chrono::Utc::now().timestamp_millis();
        sqlx::query!(
            "UPDATE conversations SET message_count = message_count + 1, updated_at = ?, last_message_preview = ? WHERE id = ?",
            now,
            preview,
            id
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }
}

// ============================================
// MESSAGE REPOSITORY
// ============================================

pub struct MessageRepository {
    pool: Arc<SqlitePool>,
}

impl MessageRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn create(&self, msg: &DbMessage) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO messages (id, conversation_id, role, content, reasoning, model_used, provider_used, 
                                  tokens_input, tokens_output, cost_nexos, cost_exos_provider, cost_exos_amount,
                                  created_at, is_streaming, tool_calls, tool_call_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
            msg.id,
            msg.conversation_id,
            msg.role,
            msg.content,
            msg.reasoning,
            msg.model_used,
            msg.provider_used,
            msg.tokens_input,
            msg.tokens_output,
            msg.cost_nexos,
            msg.cost_exos_provider,
            msg.cost_exos_amount,
            msg.created_at,
            msg.is_streaming,
            msg.tool_calls,
            msg.tool_call_id
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get(&self, id: &str) -> Result<Option<DbMessage>> {
        let row = sqlx::query_as!(DbMessage, "SELECT * FROM messages WHERE id = ?", id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }

    pub async fn update(&self, msg: &DbMessage) -> Result<()> {
        sqlx::query!(
            r#"
            UPDATE messages 
            SET content = ?, reasoning = ?, model_used = ?, provider_used = ?, 
                tokens_input = ?, tokens_output = ?, cost_nexos = ?, cost_exos_provider = ?, 
                cost_exos_amount = ?, is_streaming = ?, tool_calls = ?, tool_call_id = ?
            WHERE id = ?
            "#,
            msg.content,
            msg.reasoning,
            msg.model_used,
            msg.provider_used,
            msg.tokens_input,
            msg.tokens_output,
            msg.cost_nexos,
            msg.cost_exos_provider,
            msg.cost_exos_amount,
            msg.is_streaming,
            msg.tool_calls,
            msg.tool_call_id,
            msg.id
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete(&self, id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM messages WHERE id = ?", id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    pub async fn list_by_conversation(&self, conversation_id: &str, limit: Option<i64>, offset: Option<i64>) -> Result<Vec<DbMessage>> {
        let limit = limit.unwrap_or(100);
        let offset = offset.unwrap_or(0);
        
        let rows = sqlx::query_as!(
            DbMessage,
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?",
            conversation_id, limit, offset
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn delete_by_conversation(&self, conversation_id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM messages WHERE conversation_id = ?", conversation_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }
}

// ============================================
// PROVIDER REPOSITORY
// ============================================

pub struct ProviderRepository {
    pool: Arc<SqlitePool>,
}

impl ProviderRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn create(&self, provider: &DbProvider) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO providers (id, name, display_name, api_key_credential_name, base_url, is_active, models_cache, last_validated_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
            provider.id,
            provider.name,
            provider.display_name,
            provider.api_key_credential_name,
            provider.base_url,
            provider.is_active,
            provider.models_cache,
            provider.last_validated_at,
            provider.created_at
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get(&self, id: &str) -> Result<Option<DbProvider>> {
        let row = sqlx::query_as!(DbProvider, "SELECT * FROM providers WHERE id = ?", id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }

    pub async fn get_by_name(&self, name: &str) -> Result<Option<DbProvider>> {
        let row = sqlx::query_as!(DbProvider, "SELECT * FROM providers WHERE name = ?", name)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }

    pub async fn update(&self, provider: &DbProvider) -> Result<()> {
        sqlx::query!(
            r#"
            UPDATE providers 
            SET display_name = ?, api_key_credential_name = ?, base_url = ?, is_active = ?, 
                models_cache = ?, last_validated_at = ?
            WHERE id = ?
            "#,
            provider.display_name,
            provider.api_key_credential_name,
            provider.base_url,
            provider.is_active,
            provider.models_cache,
            provider.last_validated_at,
            provider.id
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete(&self, id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM providers WHERE id = ?", id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    pub async fn list_active(&self) -> Result<Vec<DbProvider>> {
        let rows = sqlx::query_as!(
            DbProvider,
            "SELECT * FROM providers WHERE is_active = 1 ORDER BY created_at DESC"
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn list_all(&self) -> Result<Vec<DbProvider>> {
        let rows = sqlx::query_as!(DbProvider, "SELECT * FROM providers ORDER BY created_at DESC")
            .fetch_all(&*self.pool)
            .await?;
        Ok(rows)
    }
}

// ============================================
// MODEL IDENTITY REPOSITORY
// ============================================

pub struct ModelIdentityRepository {
    pool: Arc<SqlitePool>,
}

impl ModelIdentityRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn get(&self, identity: &str) -> Result<Option<DbModelIdentity>> {
        let row = sqlx::query_as!(DbModelIdentity, "SELECT * FROM model_identities WHERE identity = ?", identity)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }

    pub async fn set(&self, identity: &DbModelIdentity) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO model_identities (identity, provider_id, model_id, reasoning_level, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(identity) DO UPDATE SET
                provider_id = excluded.provider_id,
                model_id = excluded.model_id,
                reasoning_level = excluded.reasoning_level,
                updated_at = excluded.updated_at
            "#,
            identity.identity,
            identity.provider_id,
            identity.model_id,
            identity.reasoning_level,
            identity.updated_at
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn list_all(&self) -> Result<Vec<DbModelIdentity>> {
        let rows = sqlx::query_as!(DbModelIdentity, "SELECT * FROM model_identities")
            .fetch_all(&*self.pool)
            .await?;
        Ok(rows)
    }
}

// ============================================
// RECENT PROJECTS REPOSITORY
// ============================================

pub struct RecentProjectRepository {
    pool: Arc<SqlitePool>,
}

impl RecentProjectRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn add(&self, project: &DbRecentProject) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO recent_projects (id, path, name, language, framework, git_enabled, last_opened_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(path) DO UPDATE SET
                name = excluded.name,
                language = excluded.language,
                framework = excluded.framework,
                git_enabled = excluded.git_enabled,
                last_opened_at = excluded.last_opened_at
            "#,
            project.id,
            project.path,
            project.name,
            project.language,
            project.framework,
            project.git_enabled,
            project.last_opened_at
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn list(&self, limit: Option<i64>) -> Result<Vec<DbRecentProject>> {
        let limit = limit.unwrap_or(10);
        let rows = sqlx::query_as!(
            DbRecentProject,
            "SELECT * FROM recent_projects ORDER BY last_opened_at DESC LIMIT ?",
            limit
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn remove(&self, id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM recent_projects WHERE id = ?", id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }
}

// ============================================
// NEXOS CONSUMPTION REPOSITORY
// ============================================

pub struct NexosConsumptionRepository {
    pool: Arc<SqlitePool>,
}

impl NexosConsumptionRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn record(&self, consumption: &DbNexosConsumption) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO nexos_consumption (id, conversation_id, message_id, model_identity, model_name, 
                                           provider_name, tokens_input, tokens_output, cost, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
            consumption.id,
            consumption.conversation_id,
            consumption.message_id,
            consumption.model_identity,
            consumption.model_name,
            consumption.provider_name,
            consumption.tokens_input,
            consumption.tokens_output,
            consumption.cost,
            consumption.timestamp
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_summary(&self) -> Result<Vec<DbNexosConsumption>> {
        let rows = sqlx::query_as!(
            DbNexosConsumption,
            "SELECT * FROM nexos_consumption ORDER BY timestamp DESC LIMIT 1000"
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn get_by_model(&self, model_identity: &str) -> Result<Vec<DbNexosConsumption>> {
        let rows = sqlx::query_as!(
            DbNexosConsumption,
            "SELECT * FROM nexos_consumption WHERE model_identity = ? ORDER BY timestamp DESC",
            model_identity
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn get_by_provider(&self, provider_name: &str) -> Result<Vec<DbNexosConsumption>> {
        let rows = sqlx::query_as!(
            DbNexosConsumption,
            "SELECT * FROM nexos_consumption WHERE provider_name = ? ORDER BY timestamp DESC",
            provider_name
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(rows)
    }
}

// ============================================
// EXOS CONSUMPTION REPOSITORY
// ============================================

pub struct ExosConsumptionRepository {
    pool: Arc<SqlitePool>,
}

impl ExosConsumptionRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn upsert(&self, consumption: &DbExosConsumption) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO exos_consumption (id, provider_name, balance_available, balance_used, 
                                          limit_total, percentage_used, last_checked_at, raw_response, error)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(provider_name) DO UPDATE SET
                balance_available = excluded.balance_available,
                balance_used = excluded.balance_used,
                limit_total = excluded.limit_total,
                percentage_used = excluded.percentage_used,
                last_checked_at = excluded.last_checked_at,
                raw_response = excluded.raw_response,
                error = excluded.error
            "#,
            consumption.id,
            consumption.provider_name,
            consumption.balance_available,
            consumption.balance_used,
            consumption.limit_total,
            consumption.percentage_used,
            consumption.last_checked_at,
            consumption.raw_response,
            consumption.error
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_all(&self) -> Result<Vec<DbExosConsumption>> {
        let rows = sqlx::query_as!(DbExosConsumption, "SELECT * FROM exos_consumption ORDER BY provider_name")
            .fetch_all(&*self.pool)
            .await?;
        Ok(rows)
    }

    pub async fn get(&self, provider_name: &str) -> Result<Option<DbExosConsumption>> {
        let row = sqlx::query_as!(DbExosConsumption, "SELECT * FROM exos_consumption WHERE provider_name = ?", provider_name)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }
}

// ============================================
// NEXOS RATES REPOSITORY
// ============================================

pub struct NexosRatesRepository {
    pool: Arc<SqlitePool>,
}

impl NexosRatesRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn set(&self, rate: &DbNexosRate) -> Result<()> {
        sqlx::query!(
            r#"
            INSERT INTO nexos_rates (id, provider_name, model_name, input_cost_per_1k, output_cost_per_1k, currency, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(provider_name, model_name) DO UPDATE SET
                input_cost_per_1k = excluded.input_cost_per_1k,
                output_cost_per_1k = excluded.output_cost_per_1k,
                currency = excluded.currency,
                updated_at = excluded.updated_at
            "#,
            rate.id,
            rate.provider_name,
            rate.model_name,
            rate.input_cost_per_1k,
            rate.output_cost_per_1k,
            rate.currency,
            rate.updated_at
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get(&self, provider_name: &str, model_name: &str) -> Result<Option<DbNexosRate>> {
        let row = sqlx::query_as!(DbNexosRate, "SELECT * FROM nexos_rates WHERE provider_name = ? AND model_name = ?", provider_name, model_name)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row)
    }

    pub async fn list(&self) -> Result<Vec<DbNexosRate>> {
        let rows = sqlx::query_as!(DbNexosRate, "SELECT * FROM nexos_rates ORDER BY provider_name, model_name")
            .fetch_all(&*self.pool)
            .await?;
        Ok(rows)
    }

    pub async fn delete(&self, id: &str) -> Result<()> {
        sqlx::query!("DELETE FROM nexos_rates WHERE id = ?", id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }
}

// ============================================
// SETTINGS REPOSITORY
// ============================================

pub struct SettingsRepository {
    pool: Arc<SqlitePool>,
}

impl SettingsRepository {
    pub fn new(pool: Arc<SqlitePool>) -> Self {
        Self { pool }
    }

    pub async fn get(&self, key: &str) -> Result<Option<String>> {
        let row = sqlx::query!("SELECT value FROM settings WHERE key = ?", key)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(row.map(|r| r.value))
    }

    pub async fn set(&self, key: &str, value: &str) -> Result<()> {
        let now = chrono::Utc::now().timestamp_millis();
        sqlx::query!(
            r#"
            INSERT INTO settings (key, value, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at
            "#,
            key,
            value,
            now
        )
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_all(&self) -> Result<Vec<DbSetting>> {
        let rows = sqlx::query_as!(DbSetting, "SELECT * FROM settings")
            .fetch_all(&*self.pool)
            .await?;
        Ok(rows)
    }

    pub async fn set_all(&self, settings: Vec<(&str, &str)>) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        for (key, value) in settings {
            let now = chrono::Utc::now().timestamp_millis();
            sqlx::query!(
                r#"
                INSERT INTO settings (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at
                "#,
                key,
                value,
                now
            )
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }
}