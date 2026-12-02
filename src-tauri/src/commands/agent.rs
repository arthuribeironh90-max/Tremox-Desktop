//! Agent commands for Studio

use crate::database::{get_pool, repositories::MessageRepository};
use crate::providers::{init_registry, ChatRequest, ChatResponse, ChatMessage, MessageRole, Tool, ToolChoice, ToolFunction, ReasoningLevel};
use crate::security;
use crate::database::repositories::DbMessage;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use uuid::Uuid;
use std::path::PathBuf;
use std::collections::HashMap;
use tokio::process::Command;

#[derive(Debug, Deserialize)]
pub struct AgentToolCallRequest {
    pub name: String,
    pub parameters: serde_json::Value,
}

#[derive(Debug, Serialize)]
pub struct AgentToolCallResponse {
    pub success: bool,
    pub result: Option<serde_json::Value>,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn execute_agent_tool(
    tool: AgentToolCallRequest,
    project_path: String,
    pool: State<'_, SqlitePool>
) -> Result<AgentToolCallResponse, String> {
    let result = match tool.name.as_str() {
        "read_file" => execute_read_file(&tool.parameters, &project_path).await,
        "write_file" => execute_write_file(&tool.parameters, &project_path).await,
        "edit_file" => execute_edit_file(&tool.parameters, &project_path).await,
        "list_files" => execute_list_files(&tool.parameters, &project_path).await,
        "run_command" => execute_run_command(&tool.parameters, &project_path).await,
        "search_files" => execute_search_files(&tool.parameters, &project_path).await,
        "get_diagnostics" => execute_get_diagnostics(&tool.parameters, &project_path).await,
        _ => Err(format!("Unknown tool: {}", tool.name)),
    };
    
    match result {
        Ok(value) => Ok(AgentToolCallResponse { success: true, result: Some(value), error: None }),
        Err(e) => Ok(AgentToolCallResponse { success: false, result: None, error: Some(e) }),
    }
}

async fn execute_read_file(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let path = params["path"].as_str().ok_or("Missing path parameter")?;
    let full_path = PathBuf::from(project_path).join(path);
    
    // Security: ensure path is within project
    if !full_path.starts_with(project_path) {
        return Err("Path traversal attempt".to_string());
    }
    
    let content = tokio::fs::read_to_string(&full_path).await.map_err(|e| e.to_string())?;
    Ok(serde_json::json!({ "content": content }))
}

async fn execute_write_file(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let path = params["path"].as_str().ok_or("Missing path parameter")?;
    let content = params["content"].as_str().unwrap_or("");
    let full_path = PathBuf::from(project_path).join(path);
    
    if !full_path.starts_with(project_path) {
        return Err("Path traversal attempt".to_string());
    }
    
    if let Some(parent) = full_path.parent() {
        tokio::fs::create_dir_all(parent).await.map_err(|e| e.to_string())?;
    }
    
    tokio::fs::write(&full_path, content).await.map_err(|e| e.to_string())?;
    Ok(serde_json::json!({ "success": true }))
}

async fn execute_edit_file(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let path = params["path"].as_str().ok_or("Missing path parameter")?;
    let old_str = params["old_str"].as_str().ok_or("Missing old_str parameter")?;
    let new_str = params["new_str"].as_str().unwrap_or("");
    let full_path = PathBuf::from(project_path).join(path);
    
    if !full_path.starts_with(project_path) {
        return Err("Path traversal attempt".to_string());
    }
    
    let content = tokio::fs::read_to_string(&full_path).await.map_err(|e| e.to_string())?;
    
    if !content.contains(old_str) {
        return Err("Old string not found in file".to_string());
    }
    
    let new_content = content.replace(old_str, new_str);
    tokio::fs::write(&full_path, new_content).await.map_err(|e| e.to_string())?;
    
    Ok(serde_json::json!({ "success": true }))
}

async fn execute_list_files(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let path = params["path"].as_str().unwrap_or(".");
    let full_path = PathBuf::from(project_path).join(path);
    
    if !full_path.starts_with(project_path) {
        return Err("Path traversal attempt".to_string());
    }
    
    let mut files = Vec::new();
    let mut entries = tokio::fs::read_dir(&full_path).await.map_err(|e| e.to_string())?;
    
    while let Some(entry) = entries.next_entry().await.map_err(|e| e.to_string())? {
        let file_type = entry.file_type().await.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        let relative_path = entry.path().strip_prefix(project_path).unwrap_or(&entry.path()).to_string_lossy().to_string();
        
        files.push(serde_json::json!({
            "name": name,
            "path": relative_path,
            "type": if file_type.is_dir() { "directory" } else { "file" },
        }));
    }
    
    Ok(serde_json::json!({ "files": files }))
}

async fn execute_run_command(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let command = params["command"].as_str().ok_or("Missing command parameter")?;
    let requires_confirmation = params["requires_confirmation"].as_bool().unwrap_or(false);
    
    // Check dangerous commands
    let dangerous = ["rm ", "rmdir", "del ", "format", "reset --hard", "push --force", "clean -fd"];
    let is_dangerous = dangerous.iter().any(|p| command.contains(p));
    
    if requires_confirmation && is_dangerous {
        return Err("Command requires user confirmation".to_string());
    }
    
    let shell = if cfg!(target_os = "windows") { "powershell.exe" } else { "sh" };
    let shell_arg = if cfg!(target_os = "windows") { "-Command" } else { "-c" };
    
    let mut child = Command::new(shell)
        .arg(shell_arg)
        .arg(command)
        .current_dir(project_path)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn: {}", e))?;
    
    let output = child.wait_with_output().await.map_err(|e| e.to_string())?;
    
    Ok(serde_json::json!({
        "stdout": String::from_utf8_lossy(&output.stdout),
        "stderr": String::from_utf8_lossy(&output.stderr),
        "exit_code": output.status.code().unwrap_or(-1),
    }))
}

async fn execute_search_files(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let pattern = params["pattern"].as_str().ok_or("Missing pattern parameter")?;
    let path = params["path"].as_str().unwrap_or(".");
    let full_path = PathBuf::from(project_path).join(path);
    
    if !full_path.starts_with(project_path) {
        return Err("Path traversal attempt".to_string());
    }
    
    // Simple grep-like search
    let mut results = Vec::new();
    search_files_recursive(&full_path, pattern, project_path, &mut results).await?;
    
    Ok(serde_json::json!({ "matches": results }))
}

fn search_files_recursive<'a>(dir: &'a PathBuf, pattern: &'a str, project_root: &'a str, results: &'a mut Vec<serde_json::Value>) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<(), String>> + Send + 'a>> {
    Box::pin(async move {
    let mut entries = tokio::fs::read_dir(dir).await.map_err(|e| e.to_string())?;
    
    while let Some(entry) = entries.next_entry().await.map_err(|e| e.to_string())? {
        let path = entry.path();
        let file_type = entry.file_type().await.map_err(|e| e.to_string())?;
        
        if file_type.is_dir() {
            // Skip common ignore directories
            let name = entry.file_name().to_string_lossy().to_string();
            if matches!(name.as_str(), "node_modules" | ".git" | "target" | "dist" | "build" | ".next" | "__pycache__") {
                continue;
            }
            search_files_recursive(&path, pattern, project_root, results).await?;
        } else if file_type.is_file() {
            // Only search text files
            if let Some(ext) = path.extension() {
                let ext_str = ext.to_string_lossy().to_lowercase();
                if matches!(ext_str.as_str(), "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "go" | "java" | "kt" | "swift" | "cpp" | "c" | "h" | "hpp" | "cs" | "php" | "rb" | "json" | "yaml" | "yml" | "toml" | "md" | "txt" | "html" | "css" | "scss" | "sql" | "sh" | "bash" | "ps1") {
                    if let Ok(content) = tokio::fs::read_to_string(&path).await {
                        for (line_num, line) in content.lines().enumerate() {
                            if line.contains(pattern) {
                                let relative = path.strip_prefix(project_root).unwrap_or(&path).to_string_lossy().to_string();
                                results.push(serde_json::json!({
                                    "file": relative,
                                    "line": line_num + 1,
                                    "content": line.trim(),
                                }));
                            }
                        }
                    }
                }
            }
        }
    }
    Ok(())
    })
}

async fn execute_get_diagnostics(params: &serde_json::Value, project_path: &str) -> Result<serde_json::Value, String> {
    let path = params["path"].as_str().unwrap_or(".");
    let full_path = PathBuf::from(project_path).join(path);
    
    // This would integrate with LSPs in a real implementation
    // For now, return empty diagnostics
    Ok(serde_json::json!({ "diagnostics": [] }))
}

#[tauri::command]
pub async fn start_agent_turn(
    conversation_id: String,
    user_message: String,
    pool: State<'_, SqlitePool>
) -> Result<String, String> {
    // Create a new agent turn record
    let turn_id = Uuid::new_v4().to_string();
    // In a real implementation, this would start the agent loop
    Ok(turn_id)
}

#[tauri::command]
pub async fn cancel_agent_turn(
    turn_id: String
) -> Result<(), String> {
    // Cancel the agent turn
    Ok(())
}