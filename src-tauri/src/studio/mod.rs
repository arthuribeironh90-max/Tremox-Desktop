//! Studio module - file operations, terminal, agent

pub mod file_ops;
pub mod terminal;
pub mod agent;

use anyhow::Result;
use std::path::PathBuf;
use tokio::process::Command;

/// Open a project and return basic info
pub async fn open_project(path: &str) -> Result<ProjectInfo> {
    let path_buf = PathBuf::from(path);
    let name = path_buf.file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Unknown")
        .to_string();
    
    let (language, framework, git_enabled) = detect_project_info(&path_buf).await;
    
    Ok(ProjectInfo {
        path: path.to_string(),
        name,
        language,
        framework,
        git_enabled,
    })
}

#[derive(Debug, Clone, serde::Deserialize)]
pub struct ProjectInfo {
    pub path: String,
    pub name: String,
    pub language: Option<String>,
    pub framework: Option<String>,
    pub git_enabled: bool,
}

async fn detect_project_info(path: &PathBuf) -> (Option<String>, Option<String>, bool) {
    let mut language = None;
    let mut framework = None;
    let mut git_enabled = false;
    
    if path.join(".git").exists() {
        git_enabled = true;
    }
    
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
    
    if path.join("Cargo.toml").exists() {
        language = Some("rust".to_string());
        framework = Some("Cargo".to_string());
    }
    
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
    
    if path.join("go.mod").exists() {
        language = Some("go".to_string());
    }
    
    if path.join("pom.xml").exists() {
        language = Some("java".to_string());
        framework = Some("Maven".to_string());
    } else if path.join("build.gradle").exists() || path.join("build.gradle.kts").exists() {
        language = Some("java".to_string());
        framework = Some("Gradle".to_string());
    }
    
    (language, framework, git_enabled)
}

/// Run a command in the project directory
pub async fn run_command(command: &str, cwd: &str) -> Result<CommandOutput> {
    let start = std::time::Instant::now();
    
    let shell = if cfg!(target_os = "windows") { "powershell.exe" } else { "sh" };
    let shell_arg = if cfg!(target_os = "windows") { "-Command" } else { "-c" };
    
    let mut child = Command::new(shell)
        .arg(shell_arg)
        .arg(command)
        .current_dir(cwd)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()?;
    
    let output = child.wait_with_output().await?;
    
    Ok(CommandOutput {
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
        duration: start.elapsed().as_millis() as u64,
    })
}

#[derive(Debug)]
pub struct CommandOutput {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
    pub duration: u64,
}