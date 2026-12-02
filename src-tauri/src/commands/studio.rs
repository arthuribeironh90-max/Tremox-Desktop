//! Studio commands

use crate::database::{get_pool, repositories::{RecentProjectRepository, DbRecentProject}};
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use uuid::Uuid;
use std::path::PathBuf;
use std::process::Stdio;
use tokio::process::Command;
use tokio::io::{AsyncBufReadExt, BufReader, AsyncWriteExt};
use std::sync::Arc;
use futures::FutureExt;

#[derive(Debug, Serialize, serde::Deserialize)]
pub struct ProjectInfo {
    pub id: String,
    pub path: String,
    pub name: String,
    pub language: Option<String>,
    pub framework: Option<String>,
    pub git_enabled: bool,
    pub last_opened_at: i64,
}

impl From<DbRecentProject> for ProjectInfo {
    fn from(p: DbRecentProject) -> Self {
        Self {
            id: p.id,
            path: p.path,
            name: p.name,
            language: p.language,
            framework: p.framework,
            git_enabled: p.git_enabled != 0,
            last_opened_at: p.last_opened_at,
        }
    }
}

#[tauri::command]
pub async fn open_project(path: String, pool: State<'_, SqlitePool>) -> Result<ProjectInfo, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let path_buf = PathBuf::from(&path);
    let name = path_buf.file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Unknown")
        .to_string();
    
    // Detect language/framework
    let (language, framework, git_enabled) = detect_project_info(&path_buf).await;
    
    let project = DbRecentProject {
        id: Uuid::new_v4().to_string(),
        path: path.clone(),
        name: name.clone(),
        language,
        framework,
        git_enabled: if git_enabled { 1 } else { 0 },
        last_opened_at: chrono::Utc::now().timestamp_millis(),
    };
    
    let repo = RecentProjectRepository::new(pool_arc.clone());
    repo.add(&project).await.map_err(|e| e.to_string())?;
    
    Ok(project.into())
}

#[tauri::command]
pub async fn list_recent_projects(pool: State<'_, SqlitePool>) -> Result<Vec<ProjectInfo>, String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = RecentProjectRepository::new(pool_arc);
    let projects = repo.list(Some(20)).await.map_err(|e| e.to_string())?;
    Ok(projects.into_iter().map(|p| p.into()).collect())
}

#[tauri::command]
pub async fn add_recent_project(project: ProjectInfo, pool: State<'_, SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = RecentProjectRepository::new(pool_arc);
    let db_project = DbRecentProject {
        id: project.id,
        path: project.path,
        name: project.name,
        language: project.language,
        framework: project.framework,
        git_enabled: if project.git_enabled { 1 } else { 0 },
        last_opened_at: project.last_opened_at,
    };
    repo.add(&db_project).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_recent_project(project_id: String, pool: State<'_, SqlitePool>) -> Result<(), String> {
    let pool_arc = Arc::new(pool.inner().clone());
    let repo = RecentProjectRepository::new(pool_arc);
    repo.remove(&project_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_files(path: String) -> Result<Vec<FileTreeNode>, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err("Path does not exist".to_string());
    }
    
    let nodes = build_file_tree(&path_buf, &path_buf).await?;
    Ok(nodes)
}

#[derive(Debug, Serialize)]
pub struct FileTreeNode {
    pub id: String,
    pub name: String,
    pub path: String,
    pub r#type: String, // "file" or "directory"
    pub children: Option<Vec<FileTreeNode>>,
    pub is_open: Option<bool>,
    pub is_selected: Option<bool>,
    pub size: Option<u64>,
    pub modified_at: Option<i64>,
}

fn build_file_tree<'a>(root: &'a PathBuf, current: &'a PathBuf) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<Vec<FileTreeNode>, String>> + Send + 'a>> {
    let root = root.clone();
    let current = current.clone();
    Box::pin(async move {
        let mut nodes = Vec::new();
        
        let mut entries = tokio::fs::read_dir(&current).await.map_err(|e| e.to_string())?;
        let mut entries_vec = Vec::new();
        
        while let Some(entry) = entries.next_entry().await.map_err(|e| e.to_string())? {
            let file_type = entry.file_type().await.map_err(|e| e.to_string())?;
            entries_vec.push((entry, file_type));
        }
        
        // Sort: directories first, then files, alphabetically
        entries_vec.sort_by(|a, b| {
            let a_dir = a.1.is_dir();
            let b_dir = b.1.is_dir();
            match (a_dir, b_dir) {
                (true, false) => std::cmp::Ordering::Less,
                (false, true) => std::cmp::Ordering::Greater,
                _ => a.0.file_name().cmp(&b.0.file_name()),
            }
        });
        
        for (entry, file_type) in entries_vec {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            let metadata = entry.metadata().await.map_err(|e| e.to_string())?;
            
            let id = Uuid::new_v4().to_string();
            let relative_path = path.strip_prefix(&root).unwrap_or(&path).to_string_lossy().to_string();
            
            if file_type.is_dir() {
                let children = build_file_tree(&root, &path).await.ok();
                nodes.push(FileTreeNode {
                    id,
                    name,
                    path: relative_path,
                    r#type: "directory".to_string(),
                    children,
                    is_open: Some(false),
                    is_selected: Some(false),
                    size: None,
                    modified_at: metadata.modified().ok().map(|t| t.duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64),
                });
            } else {
                nodes.push(FileTreeNode {
                    id,
                    name,
                    path: relative_path,
                    r#type: "file".to_string(),
                    children: None,
                    is_open: None,
                    is_selected: Some(false),
                    size: Some(metadata.len()),
                    modified_at: metadata.modified().ok().map(|t| t.duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64),
                });
            }
        }
        
        Ok(nodes)
    })
}

#[tauri::command]
pub async fn read_file(path: String) -> Result<String, String> {
    let content = tokio::fs::read_to_string(&path).await.map_err(|e| e.to_string())?;
    Ok(content)
}

#[tauri::command]
pub async fn write_file(path: String, content: String) -> Result<(), String> {
    // Create parent directories if needed
    if let Some(parent) = PathBuf::from(&path).parent() {
        tokio::fs::create_dir_all(parent).await.map_err(|e| e.to_string())?;
    }
    tokio::fs::write(&path, content).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_file(path: String) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);
    if path_buf.is_dir() {
        tokio::fs::remove_dir_all(path_buf).await.map_err(|e| e.to_string())
    } else {
        tokio::fs::remove_file(path_buf).await.map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub async fn rename_file(old_path: String, new_path: String) -> Result<(), String> {
    tokio::fs::rename(&old_path, &new_path).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn create_directory(path: String) -> Result<(), String> {
    tokio::fs::create_dir_all(&path).await.map_err(|e| e.to_string())
}

#[derive(Debug, Serialize)]
pub struct CommandOutput {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
    pub duration: u64,
}

#[tauri::command]
pub async fn run_command(command: String, cwd: String, requires_confirmation: bool) -> Result<CommandOutput, String> {
    let start = std::time::Instant::now();
    
    // Check if command requires confirmation (basic check)
    let dangerous_patterns = ["rm ", "rmdir", "del ", "format", "reset --hard", "push --force", "clean -fd"];
    let is_dangerous = dangerous_patterns.iter().any(|p| command.contains(p));
    
    if requires_confirmation && is_dangerous {
        // In a real app, this would prompt the user via frontend
        // For now, we'll execute but log a warning
        tracing::warn!("Executing potentially dangerous command: {}", command);
    }
    
    let shell = if cfg!(target_os = "windows") { "powershell.exe" } else { "sh" };
    let shell_arg = if cfg!(target_os = "windows") { "-Command" } else { "-c" };
    
    let mut child = Command::new(shell)
        .arg(shell_arg)
        .arg(&command)
        .current_dir(&cwd)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn command: {}", e))?;
    
    let stdout = child.stdout.take().ok_or("Failed to capture stdout")?;
    let stderr = child.stderr.take().ok_or("Failed to capture stderr")?;
    
    let mut stdout_reader = BufReader::new(stdout).lines();
    let mut stderr_reader = BufReader::new(stderr).lines();
    
    let mut stdout_lines = Vec::new();
    let mut stderr_lines = Vec::new();
    
    let stdout_fut = async {
        while let Ok(Some(line)) = stdout_reader.next_line().await {
            stdout_lines.push(line);
        }
    };
    
    let stderr_fut = async {
        while let Ok(Some(line)) = stderr_reader.next_line().await {
            stderr_lines.push(line);
        }
    };
    
    tokio::join!(stdout_fut, stderr_fut);
    
    let status = child.wait().await.map_err(|e| e.to_string())?;
    let exit_code = status.code().unwrap_or(-1);
    
    Ok(CommandOutput {
        stdout: stdout_lines.join("\n"),
        stderr: stderr_lines.join("\n"),
        exit_code,
        duration: start.elapsed().as_millis() as u64,
    })
}

#[tauri::command]
pub async fn create_terminal(project_id: String, shell: String, cols: u16, rows: u16) -> Result<String, String> {
    // In a real implementation, this would create a PTY session
    // For now, return a terminal ID
    let terminal_id = Uuid::new_v4().to_string();
    Ok(terminal_id)
}

#[tauri::command]
pub async fn write_terminal(terminal_id: String, data: String) -> Result<(), String> {
    // Write to PTY
    Ok(())
}

#[tauri::command]
pub async fn resize_terminal(terminal_id: String, cols: u16, rows: u16) -> Result<(), String> {
    // Resize PTY
    Ok(())
}

#[tauri::command]
pub async fn close_terminal(terminal_id: String) -> Result<(), String> {
    // Close PTY
    Ok(())
}

async fn detect_project_info(path: &PathBuf) -> (Option<String>, Option<String>, bool) {
    let mut language = None;
    let mut framework = None;
    let mut git_enabled = false;
    
    // Check for git
    if path.join(".git").exists() {
        git_enabled = true;
    }
    
    // Check for package.json (Node.js)
    if path.join("package.json").exists() {
        language = Some("javascript".to_string());
        if let Ok(content) = tokio::fs::read_to_string(path.join("package.json")).await {
            if content.contains("react") { framework = Some("React".to_string()); }
            else if content.contains("vue") { framework = Some("Vue".to_string()); }
            else if content.contains("svelte") { framework = Some("Svelte".to_string()); }
            else if content.contains("next") { framework = Some("Next.js".to_string()); }
            else if content.contains("nuxt") { framework = Some("Nuxt".to_string()); }
            else if content.contains("express") { framework = Some("Express".to_string()); }
        }
    }
    
    // Check for Cargo.toml (Rust)
    if path.join("Cargo.toml").exists() {
        language = Some("rust".to_string());
        framework = Some("Cargo".to_string());
    }
    
    // Check for pyproject.toml / requirements.txt (Python)
    if path.join("pyproject.toml").exists() || path.join("requirements.txt").exists() {
        language = Some("python".to_string());
        if path.join("pyproject.toml").exists() {
            if let Ok(content) = tokio::fs::read_to_string(path.join("pyproject.toml")).await {
                if content.contains("django") { framework = Some("Django".to_string()); }
                else if content.contains("fastapi") { framework = Some("FastAPI".to_string()); }
                else if content.contains("flask") { framework = Some("Flask".to_string()); }
            }
        }
    }
    
    // Check for go.mod (Go)
    if path.join("go.mod").exists() {
        language = Some("go".to_string());
    }
    
    // Check for pom.xml / build.gradle (Java)
    if path.join("pom.xml").exists() {
        language = Some("java".to_string());
        framework = Some("Maven".to_string());
    } else if path.join("build.gradle").exists() || path.join("build.gradle.kts").exists() {
        language = Some("java".to_string());
        framework = Some("Gradle".to_string());
    }
    
    (language, framework, git_enabled)
}