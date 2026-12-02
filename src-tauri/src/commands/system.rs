//! System commands

use tauri::{AppHandle, Manager};
use serde::{Deserialize, Serialize};
use std::process::Command;
use std::sync::mpsc;
use tauri_plugin_dialog::FilePath;

#[derive(Debug, Serialize)]
pub struct SelectFolderResponse {
    pub path: Option<String>,
}

#[tauri::command]
pub async fn select_folder(app: AppHandle) -> Result<SelectFolderResponse, String> {
    use tauri_plugin_dialog::DialogExt;
    
    let (tx, rx) = mpsc::channel();
    app.dialog()
        .file()
        .pick_folder(move |path: Option<FilePath>| {
            let result = path.map(|p| p.to_string());
            tx.send(result).ok();
        });
    
    let path = rx.recv().unwrap_or(None);
    Ok(SelectFolderResponse { path })
}

#[derive(Debug, Serialize)]
pub struct SelectFileResponse {
    pub path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SelectFileRequest {
    pub filters: Option<Vec<FileFilter>>,
}

#[derive(Debug, Deserialize)]
pub struct FileFilter {
    pub name: String,
    pub extensions: Vec<String>,
}

#[tauri::command]
pub async fn select_file(app: AppHandle, request: SelectFileRequest) -> Result<SelectFileResponse, String> {
    use tauri_plugin_dialog::DialogExt;
    
    let mut dialog = app.dialog().file();
    
    if let Some(filters) = request.filters {
        for filter in filters {
            let extensions: Vec<&str> = filter.extensions.iter().map(|s| s.as_str()).collect();
            dialog = dialog.add_filter(&filter.name, &extensions);
        }
    }
    
    let (tx, rx) = mpsc::channel();
    dialog.pick_file(move |path: Option<FilePath>| {
        let result = path.map(|p| p.to_string());
        tx.send(result).ok();
    });
    
    let path = rx.recv().unwrap_or(None);
    Ok(SelectFileResponse { path })
}

#[derive(Debug, Serialize)]
pub struct SaveFileResponse {
    pub path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SaveFileRequest {
    pub default_path: String,
    pub filters: Option<Vec<FileFilter>>,
}

#[tauri::command]
pub async fn save_file_dialog(app: AppHandle, request: SaveFileRequest) -> Result<SaveFileResponse, String> {
    use tauri_plugin_dialog::DialogExt;
    
    let mut dialog = app.dialog().file();
    
    if let Some(filters) = request.filters {
        for filter in filters {
            let extensions: Vec<&str> = filter.extensions.iter().map(|s| s.as_str()).collect();
            dialog = dialog.add_filter(&filter.name, &extensions);
        }
    }
    
    let (tx, rx) = mpsc::channel();
    dialog.set_file_name(&request.default_path).save_file(move |path: Option<FilePath>| {
        let result = path.map(|p| p.to_string());
        tx.send(result).ok();
    });
    
    let path = rx.recv().unwrap_or(None);
    Ok(SaveFileResponse { path })
}

#[derive(Debug, Deserialize)]
pub struct MessageBoxRequest {
    pub r#type: String, // "info", "warning", "error", "question"
    pub title: String,
    pub message: String,
    pub buttons: Option<Vec<String>>,
}

#[derive(Debug, Serialize)]
pub struct MessageBoxResponse {
    pub button_index: i32,
}

#[tauri::command]
pub async fn show_message_box(app: AppHandle, request: MessageBoxRequest) -> Result<MessageBoxResponse, String> {
    use tauri_plugin_dialog::DialogExt;
    
    let kind = match request.r#type.as_str() {
        "info" => tauri_plugin_dialog::MessageDialogKind::Info,
        "warning" => tauri_plugin_dialog::MessageDialogKind::Warning,
        "error" => tauri_plugin_dialog::MessageDialogKind::Error,
        _ => tauri_plugin_dialog::MessageDialogKind::Info,
    };
    
    let _buttons = request.buttons.unwrap_or_else(|| vec!["OK".to_string()]);
    
    // Tauri dialog doesn't directly return button index, simplified
    app.dialog()
        .message(&request.message)
        .title(&request.title)
        .kind(kind)
        .show(|_| {});
    
    Ok(MessageBoxResponse { button_index: 0 })
}

#[tauri::command]
pub async fn open_external(url: String) -> Result<(), String> {
    use tauri_plugin_opener::open_url;
    open_url(&url, Option::<&str>::None).map_err(|e| e.to_string())
}

#[derive(Debug, Serialize)]
pub struct AppVersionResponse {
    pub version: String,
}

#[tauri::command]
pub async fn get_app_version() -> Result<AppVersionResponse, String> {
    Ok(AppVersionResponse {
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

#[derive(Debug, Serialize)]
pub struct UpdateCheckResponse {
    pub available: bool,
    pub version: Option<String>,
    pub notes: Option<String>,
}

#[tauri::command]
pub async fn check_for_updates() -> Result<UpdateCheckResponse, String> {
    // Placeholder - would integrate with Tauri updater
    Ok(UpdateCheckResponse {
        available: false,
        version: None,
        notes: None,
    })
}

#[tauri::command]
pub async fn install_update() -> Result<(), String> {
    // Placeholder - would integrate with Tauri updater
    Err("Not implemented".to_string())
}

#[tauri::command]
pub async fn get_system_info() -> Result<SystemInfoResponse, String> {
    Ok(SystemInfoResponse {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        rust_version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

#[derive(Debug, Serialize)]
pub struct SystemInfoResponse {
    pub os: String,
    pub arch: String,
    pub rust_version: String,
}