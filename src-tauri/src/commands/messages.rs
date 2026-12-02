//! Messages commands

use crate::database::{get_pool, repositories::{MessageRepository, ConversationRepository}};
use crate::database::repositories::DbMessage;
use crate::providers::{init_registry, ChatRequest, ChatResponse, ChatChunk, ReasoningLevel, MessageRole};
use crate::security;
use crate::consumption::record_nexos_consumption;
use serde::{Deserialize, Serialize};
use tauri::State;
use sqlx::SqlitePool;
use uuid::Uuid;
use futures::StreamExt;
use std::sync::Arc;
use tauri::Emitter;

#[derive(Debug, Deserialize)]
pub struct SendMessageRequest {
    pub conversation_id: String,
    pub message: String,
    pub model_identity: String,
    pub reasoning_level: String,
    pub system_prompt: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SendMessageResponse {
    pub id: String,
    pub content: String,
    pub reasoning: Option<String>,
    pub model_used: String,
    pub provider_used: String,
    pub tokens_input: u32,
    pub tokens_output: u32,
    pub finish_reason: String,
}

#[tauri::command]
pub async fn list_messages(
    conversation_id: String,
    limit: Option<i64>,
    offset: Option<i64>,
    pool: State<'_, SqlitePool>
) -> Result<Vec<DbMessage>, String> {
    let pool_arc = std::sync::Arc::new(pool.inner().clone());
    let repo = MessageRepository::new(pool_arc);
    repo.list_by_conversation(&conversation_id, limit, offset).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn send_chat_message(
    request: SendMessageRequest,
    pool: State<'_, SqlitePool>,
    app_handle: tauri::AppHandle
) -> Result<SendMessageResponse, String> {
    let pool_arc = std::sync::Arc::new(pool.inner().clone());
    
    // Get conversation
    let conv_repo = ConversationRepository::new(pool_arc.clone());
    let mut conversation = conv_repo.get(&request.conversation_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Conversation not found".to_string())?;
    
    // Get model identity config
    let model_repo = crate::database::repositories::ModelIdentityRepository::new(pool_arc.clone());
    let model_identity = model_repo.get(&request.model_identity).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Model identity not configured".to_string())?;
    
    // Get provider
    let provider_repo = crate::database::repositories::ProviderRepository::new(pool_arc.clone());
    let provider = provider_repo.get(&model_identity.provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    // Get API key from credential manager
    let api_key = security::get_credential(&provider.api_key_credential_name)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "API key not found in credential manager".to_string())?;
    
    // Build chat request
    let user_message = crate::providers::ChatMessage {
        role: MessageRole::User,
        content: request.message,
        name: None,
        tool_calls: None,
        tool_call_id: None,
    };
    
    let reasoning_level = match request.reasoning_level.as_str() {
        "flash" => ReasoningLevel::Flash,
        "light" => ReasoningLevel::Light,
        "deep" => ReasoningLevel::Deep,
        "ultra" => ReasoningLevel::Ultra,
        "studiomax" => ReasoningLevel::StudioMax,
        _ => ReasoningLevel::Flash,
    };
    
    let chat_request = ChatRequest {
        messages: vec![user_message],
        model: model_identity.model_id.clone(),
        reasoning_level: Some(reasoning_level),
        temperature: Some(0.7),
        max_tokens: None,
        stream: false,
        tools: None,
        tool_choice: None,
        system_prompt: request.system_prompt,
    };
    
    // Get provider adapter
    let registry = init_registry();
    let provider_adapter = registry.get(&provider.name)
        .ok_or_else(|| "Provider adapter not found".to_string())?;
    
    // Send request
    let response = provider_adapter.chat_completion(chat_request, &api_key, provider.base_url.as_deref()).await
        .map_err(|e| format!("Chat completion failed: {}", e))?;
    
    // Save assistant message
    let msg_repo = MessageRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let assistant_msg = DbMessage {
        id: Uuid::new_v4().to_string(),
        conversation_id: request.conversation_id.clone(),
        role: "assistant".to_string(),
        content: response.choices[0].message.content.clone(),
        reasoning: None,
        model_used: Some(response.model.clone()),
        provider_used: Some(provider.name.clone()),
        tokens_input: response.usage.as_ref().map(|u| u.prompt_tokens as i64),
        tokens_output: response.usage.as_ref().map(|u| u.completion_tokens as i64),
        cost_nexos: None,
        cost_exos_provider: None,
        cost_exos_amount: None,
        created_at: chrono::Utc::now().timestamp_millis(),
        is_streaming: 0,
        tool_calls: response.choices[0].message.tool_calls.as_ref().map(|t| serde_json::to_string(t).unwrap()),
        tool_call_id: None,
    };
    
    msg_repo.create(&assistant_msg).await.map_err(|e| e.to_string())?;
    
    // Update conversation - just update the updated_at and message_count
    let pool_arc = std::sync::Arc::new(pool.inner().clone());
    let conv_repo = ConversationRepository::new(pool_arc);
    conversation.updated_at = chrono::Utc::now().timestamp_millis();
    conversation.message_count += 1;
    conversation.last_message_preview = Some(assistant_msg.content[..assistant_msg.content.len().min(100)].to_string());
    conversation.update(&conversation).await.map_err(|e| e.to_string())?;
    
    // Record Nexos consumption
    if let (Some(input), Some(output)) = (assistant_msg.tokens_input, assistant_msg.tokens_output) {
        let pool_arc = std::sync::Arc::new(pool.inner().clone());
        let _ = record_nexos_consumption(
            pool_arc,
            Some(request.conversation_id.clone()),
            Some(assistant_msg.id.clone()),
            &request.model_identity,
            &model_identity.model_id,
            &provider.name,
            input as u32,
            output as u32,
        ).await;
    }
    
    Ok(SendMessageResponse {
        id: assistant_msg.id,
        content: response.choices[0].message.content,
        reasoning: None,
        model_used: response.model,
        provider_used: provider.name,
        tokens_input: response.usage.as_ref().map(|u| u.prompt_tokens).unwrap_or(0),
        tokens_output: response.usage.as_ref().map(|u| u.completion_tokens).unwrap_or(0),
        finish_reason: format!("{:?}", response.choices[0].finish_reason).to_lowercase(),
    })
}

#[tauri::command]
pub async fn stream_chat_message(
    request: SendMessageRequest,
    pool: State<'_, SqlitePool>,
    app_handle: tauri::AppHandle
) -> Result<(), String> {
    let pool_arc = std::sync::Arc::new(pool.inner().clone());
    
    // Get conversation
    let conv_repo = ConversationRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let mut conversation = conv_repo.get(&request.conversation_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Conversation not found".to_string())?;
    
    // Get model identity config
    let model_repo = crate::database::repositories::ModelIdentityRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let model_identity = model_repo.get(&request.model_identity).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Model identity not configured".to_string())?;
    
    // Get provider
    let provider_repo = crate::database::repositories::ProviderRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let provider = provider_repo.get(&model_identity.provider_id).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "Provider not found".to_string())?;
    
    // Get API key
    let api_key = security::get_credential(&provider.api_key_credential_name)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "API key not found".to_string())?;
    
    // Build chat request
    let user_message = crate::providers::ChatMessage {
        role: MessageRole::User,
        content: request.message,
        name: None,
        tool_calls: None,
        tool_call_id: None,
    };
    
    let reasoning_level = match request.reasoning_level.as_str() {
        "flash" => ReasoningLevel::Flash,
        "light" => ReasoningLevel::Light,
        "deep" => ReasoningLevel::Deep,
        "ultra" => ReasoningLevel::Ultra,
        "studiomax" => ReasoningLevel::StudioMax,
        _ => ReasoningLevel::Flash,
    };
    
    let chat_request = ChatRequest {
        messages: vec![user_message],
        model: model_identity.model_id.clone(),
        reasoning_level: Some(reasoning_level),
        temperature: Some(0.7),
        max_tokens: None,
        stream: true,
        tools: None,
        tool_choice: None,
        system_prompt: request.system_prompt,
    };
    
    // Get provider adapter
    let registry = init_registry();
    let provider_adapter = registry.get(&provider.name)
        .ok_or_else(|| "Provider adapter not found".to_string())?;
    
    // Create streaming message placeholder
    let msg_repo = MessageRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let streaming_msg_id = Uuid::new_v4().to_string();
    let streaming_msg = DbMessage {
        id: streaming_msg_id.clone(),
        conversation_id: request.conversation_id.clone(),
        role: "assistant".to_string(),
        content: String::new(),
        reasoning: None,
        model_used: None,
        provider_used: None,
        tokens_input: None,
        tokens_output: None,
        cost_nexos: None,
        cost_exos_provider: None,
        cost_exos_amount: None,
        created_at: chrono::Utc::now().timestamp_millis(),
        is_streaming: 1,
        tool_calls: None,
        tool_call_id: None,
    };
    
    msg_repo.create(&streaming_msg).await.map_err(|e| e.to_string())?;
    
    // Stream response
    let stream = provider_adapter.chat_completion_stream(chat_request, &api_key, provider.base_url.as_deref()).await
        .map_err(|e| format!("Stream failed: {}", e))?;
    
    let mut accumulated_content = String::new();
    let mut accumulated_reasoning = String::new();
    let mut total_input_tokens = 0u32;
    let mut total_output_tokens = 0u32;
    let mut final_finish_reason = "stop";
    
    let mut stream = std::pin::pin!(stream);
    while let Some(chunk_result) = stream.next().await {
        match chunk_result {
            Ok(chunk) => {
                if let Some(choice) = chunk.choices.first() {
                    if let Some(content) = &choice.delta.content {
                        accumulated_content.push_str(content);
                    }
                    if let Some(reasoning) = &choice.delta.reasoning {
                        accumulated_reasoning.push_str(reasoning);
                    }
                    if let Some(reason) = &choice.finish_reason {
                        final_finish_reason = &format!("{:?}", reason).to_lowercase();
                    }
                    
                    // Emit chunk to frontend
                    app_handle.emit("chat_chunk", serde_json::json!({
                        "conversation_id": request.conversation_id,
                        "message_id": streaming_msg_id,
                        "delta": choice.delta.content,
                        "reasoning_delta": choice.delta.reasoning,
                        "finish_reason": choice.finish_reason.as_ref().map(|r| format!("{:?}", r).to_lowercase()),
                    })).ok();
                }
                
                if let Some(usage) = &chunk.usage {
                    total_input_tokens = usage.prompt_tokens;
                    total_output_tokens = usage.completion_tokens;
                }
            }
            Err(e) => {
                app_handle.emit("chat_error", serde_json::json!({
                    "conversation_id": request.conversation_id,
                    "error": e.to_string(),
                })).ok();
                break;
            }
        }
    }
    
    // Update message with final content
    let mut final_msg = streaming_msg;
    final_msg.content = accumulated_content;
    final_msg.reasoning = if accumulated_reasoning.is_empty() { None } else { Some(accumulated_reasoning) };
    final_msg.model_used = Some(model_identity.model_id.clone());
    final_msg.provider_used = Some(provider.name.clone());
    final_msg.tokens_input = Some(total_input_tokens as i64);
    final_msg.tokens_output = Some(total_output_tokens as i64);
    final_msg.is_streaming = 0;
    
    let msg_repo = MessageRepository::new(std::sync::Arc::new(pool.inner().clone()));
    msg_repo.update(&final_msg).await.map_err(|e| e.to_string())?;
    
    // Update conversation
    let pool_arc = std::sync::Arc::new(pool.inner().clone());
    let conv_repo = ConversationRepository::new(std::sync::Arc::new(pool.inner().clone()));
    conversation.updated_at = chrono::Utc::now().timestamp_millis();
    conversation.message_count += 1;
    conversation.last_message_preview = Some(final_msg.content[..final_msg.content.len().min(100)].to_string());
    conversation.update(&conversation).await.map_err(|e| e.to_string())?;
    
    // Record consumption
    if total_input_tokens > 0 || total_output_tokens > 0 {
        let _ = record_nexos_consumption(
            std::sync::Arc::new(pool.inner().clone()),
            Some(request.conversation_id),
            Some(streaming_msg_id),
            &request.model_identity,
            &model_identity.model_id,
            &provider.name,
            total_input_tokens,
            total_output_tokens,
        ).await;
    }
    
    // Emit stream end
    app_handle.emit("chat_stream_end", serde_json::json!({
        "conversation_id": request.conversation_id,
        "finish_reason": final_finish_reason,
    })).ok();
    
    Ok(())
}

#[tauri::command]
pub async fn cancel_generation(
    conversation_id: String,
    pool: State<'_, SqlitePool>
) -> Result<(), String> {
    // Find streaming message and mark as cancelled
    let msg_repo = MessageRepository::new(std::sync::Arc::new(pool.inner().clone()));
    let messages = msg_repo.list_by_conversation(&conversation_id, Some(10), None).await.map_err(|e| e.to_string())?;
    
    for msg in messages.iter().rev() {
        if msg.is_streaming == 1 && msg.role == "assistant" {
            let mut cancelled_msg = msg.clone();
            cancelled_msg.is_streaming = 0;
            cancelled_msg.content.push_str("\n\n*[Geração cancelada]*");
            msg_repo.update(&cancelled_msg).await.map_err(|e| e.to_string())?;
            break;
        }
    }
    
    Ok(())
}