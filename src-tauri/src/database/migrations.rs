//! Database migrations

use anyhow::Result;
use sqlx::SqlitePool;
use sqlx::migrate::Migrator;

/// Run database migrations
pub async fn run(pool: &SqlitePool) -> Result<()> {
    let migrator = Migrator::new(std::path::Path::new("../migrations")).await?;
    migrator.run(pool).await?;
    tracing::info!("Database migrations completed");
    Ok(())
}

/// Get current migration version
pub async fn version(pool: &SqlitePool) -> Result<i64> {
    let row = sqlx::query!("SELECT MAX(version) as version FROM _sqlx_migrations")
        .fetch_one(pool)
        .await?;
    Ok(row.version.unwrap_or(0))
}