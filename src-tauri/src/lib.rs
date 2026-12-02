//! Tremox Desktop - Main library entry point

mod database;
mod security;
mod providers;
mod models;
mod studio;
mod consumption;
mod commands;

use database::{init as init_db, get_pool};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            // Initialize database
            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = init_db(&app_handle).await {
                    tracing::error!("Failed to initialize database: {}", e);
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Settings
            commands::settings::get_all_settings,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::settings::set_all_settings,
            
            // Providers
            commands::providers::add_provider,
            commands::providers::remove_provider,
            commands::providers::validate_provider,
            commands::providers::list_provider_models,
            commands::providers::list_active_providers,
            
            // Model Identities
            commands::model_identities::get_model_identities,
            commands::model_identities::set_model_identity,
            
            // Conversations
            commands::conversations::create_conversation,
            commands::conversations::list_conversations,
            commands::conversations::get_conversation,
            commands::conversations::update_conversation,
            commands::conversations::delete_conversation,
            
            // Messages
            commands::messages::list_messages,
            commands::messages::send_chat_message,
            commands::messages::stream_chat_message,
            commands::messages::cancel_generation,
            
            // Studio
            commands::studio::open_project,
            commands::studio::list_recent_projects,
            commands::studio::add_recent_project,
            commands::studio::remove_recent_project,
            commands::studio::list_files,
            commands::studio::read_file,
            commands::studio::write_file,
            commands::studio::delete_file,
            commands::studio::rename_file,
            commands::studio::create_directory,
            commands::studio::run_command,
            commands::studio::create_terminal,
            commands::studio::write_terminal,
            commands::studio::resize_terminal,
            commands::studio::close_terminal,
            
            // Agent
            commands::agent::execute_agent_tool,
            commands::agent::start_agent_turn,
            commands::agent::cancel_agent_turn,
            
            // Consumption
            commands::consumption::get_nexos_summary,
            commands::consumption::get_exos_status,
            commands::consumption::record_nexos_consumption,
            commands::consumption::refresh_exos_provider,
            commands::consumption::get_nexos_rates,
            commands::consumption::set_nexos_rate,
            commands::consumption::delete_nexos_rate,
            
            // System
            commands::system::select_folder,
            commands::system::select_file,
            commands::system::save_file_dialog,
            commands::system::show_message_box,
            commands::system::open_external,
            commands::system::get_app_version,
            commands::system::check_for_updates,
            commands::system::install_update,
            
            // Security
            commands::security::store_credential,
            commands::security::get_credential,
            commands::security::delete_credential,
            commands::security::list_credentials,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}