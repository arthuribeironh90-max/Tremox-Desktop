//! Database connection pool

use anyhow::Result;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::Manager;

/// Get database file path
fn get_db_path(app_handle: &tauri::AppHandle) -> PathBuf {
    let app_dir = app_handle
        .path()
        .app_data_dir()
        .expect("Failed to get app data directory");
    
    std::fs::create_dir_all(&app_dir).expect("Failed to create app data directory");
    app_dir.join("tremox.db")
}

/// Create connection pool with optimized settings
pub async fn create_pool(app_handle: &tauri::AppHandle) -> Result<Arc<SqlitePool>> {
    let db_path = get_db_path(app_handle);
    
    let options = SqliteConnectOptions::new()
        .filename(&db_path)
        .create_if_missing(true)
        .journal_mode(sqlx::sqlite::SqliteJournalMode::Wal)
        .synchronous(sqlx::sqlite::SqliteSynchronous::Normal)
        .busy_timeout(std::time::Duration::from_secs(30))
        .pragma("foreign_keys", "ON")
        .pragma("temp_store", "MEMORY")
        .pragma("mmap_size", "268435456"); // 256MB
    
    let pool = SqlitePoolOptions::new()
        .max_connections(10)
        .min_connections(1)
        .acquire_timeout(std::time::Duration::from_secs(30))
        .idle_timeout(std::time::Duration::from_secs(600))
        .connect_with(options)
        .await?;
    
    tracing::info!("Database pool created at: {}", db_path.display());
    Ok(Arc::new(pool))
}