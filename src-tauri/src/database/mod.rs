//! Database module - SQLite connection pool and repositories

pub mod pool;
pub mod repositories;
pub mod migrations;

use std::sync::Arc;
use anyhow::Result;
use sqlx::SqlitePool;
use tauri::Manager;

/// Initialize database connection pool and run migrations
pub async fn init(app_handle: &tauri::AppHandle) -> Result<Arc<SqlitePool>> {
    let pool = pool::create_pool(app_handle).await?;
    migrations::run(&pool).await?;
    
    // Store pool in app state for access in commands
    app_handle.manage(pool.clone());
    
    Ok(pool)
}

/// Get database pool from app state
pub fn get_pool(app_handle: &tauri::AppHandle) -> Arc<SqlitePool> {
    app_handle.state::<Arc<SqlitePool>>().inner().clone()
}