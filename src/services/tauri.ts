// ============================================
// SERVIÇOS TAURI - COMUNICAÇÃO FRONTEND <-> BACKEND
// ============================================

import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import type {
  Conversation,
  Message,
  ProviderInfo,
  ModelInfo,
  ModelIdentityConfig,
  ReasoningLevel,
  ModelIdentity,
  Project,
  FileTreeNode,
  CommandOutput,
  AgentAction,
  NexosSummary,
  ExosConsumption,
  NexosRate,
  Settings,
  ChatRequest,
  ChatResponse,
  ChatChunk,
  Attachment,
} from '../types';

// ============================================
// TIPOS DE RESPOSTA TAURI
// ============================================

interface TauriResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================
// CONFIGURAÇÕES
// ============================================

export async function getAllSettings(): Promise<Settings> {
  return invoke('settings_get_all');
}

export async function getSetting(key: string): Promise<string> {
  return invoke('settings_get', { key });
}

export async function setSetting(key: string, value: string): Promise<void> {
  return invoke('settings_set', { key, value });
}

export async function setAllSettings(settings: Settings): Promise<void> {
  return invoke('settings_set_all', { settings });
}

// ============================================
// PROVEDORES
// ============================================

export interface AddProviderRequest {
  name: string;
  apiKey: string;
  baseUrl?: string;
  [key: string]: unknown;
}

export interface AddProviderResponse {
  providerId: string;
  provider: ProviderInfo;
}

export async function addProvider(request: AddProviderRequest): Promise<AddProviderResponse> {
  return invoke('provider_add', request);
}

export async function removeProvider(providerId: string): Promise<void> {
  return invoke('provider_remove', { providerId });
}

export async function validateProvider(providerId: string): Promise<{ valid: boolean; error?: string }> {
  return invoke('provider_validate', { providerId });
}

export async function listProviderModels(providerId: string): Promise<ModelInfo[]> {
  return invoke('provider_list_models', { providerId });
}

export async function getActiveProviders(): Promise<ProviderInfo[]> {
  return invoke('provider_list_active');
}

// ============================================
// IDENTIDADES DE MODELO
// ============================================

export async function getModelIdentities(): Promise<Record<ModelIdentity, ModelIdentityConfig>> {
  return invoke('model_identities_get');
}

export async function setModelIdentity(identity: ModelIdentity, config: ModelIdentityConfig): Promise<void> {
  return invoke('model_identity_set', { identity, config });
}

// ============================================
// CHAT / CONVERSAS
// ============================================

export async function createConversation(
  title: string,
  modelIdentity: ModelIdentity,
  reasoningLevel: ReasoningLevel,
  projectPath?: string
): Promise<Conversation> {
  return invoke('conversation_create', { title, modelIdentity, reasoningLevel, projectPath });
}

export async function listConversations(): Promise<Conversation[]> {
  return invoke('conversation_list');
}

export async function getConversation(id: string): Promise<Conversation> {
  return invoke('conversation_get', { id });
}

export async function updateConversation(id: string, updates: Partial<Conversation>): Promise<void> {
  return invoke('conversation_update', { id, updates });
}

export async function deleteConversation(id: string): Promise<void> {
  return invoke('conversation_delete', { id });
}

export async function listMessages(conversationId: string, limit?: number, offset?: number): Promise<Message[]> {
  return invoke('message_list', { conversationId, limit, offset });
}

export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
  return invoke('chat_send_message', { request });
}

export async function* streamChatMessage(request: ChatRequest): AsyncGenerator<ChatChunk, void, unknown> {
  // Usar event listener para streaming
  const chunks: ChatChunk[] = [];
  let finished = false;
  let error: Error | null = null;
  
  const unlisten = await listen<ChatChunk>('chat_chunk', (event) => {
    chunks.push(event.payload);
  });
  
  const unlistenEnd = await listen<{ conversationId: string; finishReason: string; error?: string }>('chat_stream_end', (event) => {
    finished = true;
    if (event.payload.error) {
      error = new Error(event.payload.error);
    }
    unlisten();
    unlistenEnd();
  });
  
  try {
    await invoke('chat_stream_message', { request });
    
    for (const chunk of chunks) {
      yield chunk;
    }
    
    if (error) throw error;
  } catch (e) {
    unlisten();
    unlistenEnd();
    throw e;
  }
}

export async function cancelGeneration(conversationId: string): Promise<void> {
  return invoke('chat_cancel_generation', { conversationId });
}

// ============================================
// STUDIO
// ============================================

export async function openProject(path: string): Promise<Project> {
  return invoke('studio_open_project', { path });
}

export async function listRecentProjects(): Promise<Project[]> {
  return invoke('studio_list_recent_projects');
}

export async function addRecentProject(project: Project): Promise<void> {
  return invoke('studio_add_recent_project', { project });
}

export async function removeRecentProject(projectId: string): Promise<void> {
  return invoke('studio_remove_recent_project', { projectId });
}

export async function listFiles(path: string): Promise<FileTreeNode[]> {
  return invoke('studio_list_files', { path });
}

export async function readFile(path: string): Promise<string> {
  return invoke('studio_read_file', { path });
}

export async function writeFile(path: string, content: string): Promise<void> {
  return invoke('studio_write_file', { path, content });
}

export async function deleteFile(path: string): Promise<void> {
  return invoke('studio_delete_file', { path });
}

export async function renameFile(oldPath: string, newPath: string): Promise<void> {
  return invoke('studio_rename_file', { oldPath, newPath });
}

export async function createDirectory(path: string): Promise<void> {
  return invoke('studio_create_directory', { path });
}

export async function runCommand(command: string, cwd: string, requiresConfirmation: boolean): Promise<CommandOutput> {
  return invoke('studio_run_command', { command, cwd, requiresConfirmation });
}

export async function createTerminal(projectId: string, shell: string, cols: number, rows: number): Promise<string> {
  return invoke('studio_create_terminal', { projectId, shell, cols, rows });
}

export async function writeTerminal(terminalId: string, data: string): Promise<void> {
  return invoke('studio_write_terminal', { terminalId, data });
}

export async function resizeTerminal(terminalId: string, cols: number, rows: number): Promise<void> {
  return invoke('studio_resize_terminal', { terminalId, cols, rows });
}

export async function closeTerminal(terminalId: string): Promise<void> {
  return invoke('studio_close_terminal', { terminalId });
}

// Agent
export interface AgentToolCall {
  name: string;
  parameters: Record<string, unknown>;
}

export interface AgentToolResult {
  success: boolean;
  result?: unknown;
  error?: string;
}

export async function executeAgentTool(tool: AgentToolCall): Promise<AgentToolResult> {
  return invoke('agent_execute_tool', { tool });
}

export async function startAgentTurn(conversationId: string, userMessage: string): Promise<string> {
  return invoke('agent_start_turn', { conversationId, userMessage });
}

export async function cancelAgentTurn(turnId: string): Promise<void> {
  return invoke('agent_cancel_turn', { turnId });
}

// ============================================
// CONSUMO (NEXOS/EXOS)
// ============================================

export async function getNexosSummary(): Promise<NexosSummary> {
  return invoke('consumption_get_nexos');
}

export async function getExosStatus(): Promise<ExosConsumption[]> {
  return invoke('consumption_get_exos');
}

export async function recordNexosConsumption(data: {
  conversationId?: string;
  messageId?: string;
  modelIdentity: ModelIdentity;
  modelName: string;
  providerName: string;
  tokensInput: number;
  tokensOutput: number;
  cost: number;
}): Promise<void> {
  return invoke('consumption_record_nexos', { data });
}

export async function refreshExosProvider(providerName: string): Promise<ExosConsumption> {
  return invoke('consumption_refresh_exos', { providerName });
}

export async function getNexosRates(): Promise<NexosRate[]> {
  return invoke('consumption_get_rates');
}

export async function setNexosRate(rate: Omit<NexosRate, 'id' | 'updatedAt'>): Promise<NexosRate> {
  return invoke('consumption_set_rate', { rate });
}

export async function deleteNexosRate(rateId: string): Promise<void> {
  return invoke('consumption_delete_rate', { rateId });
}

// ============================================
// SISTEMA / ARQUIVOS
// ============================================

export async function selectFolder(): Promise<string | null> {
  return invoke('dialog_select_folder');
}

export async function selectFile(filters?: { name: string; extensions: string[] }[]): Promise<string | null> {
  return invoke('dialog_select_file', { filters });
}

export async function saveFileDialog(defaultPath: string, filters?: { name: string; extensions: string[] }[]): Promise<string | null> {
  return invoke('dialog_save_file', { defaultPath, filters });
}

export async function showMessageBox(
  type: 'info' | 'warning' | 'error' | 'question',
  title: string,
  message: string,
  buttons?: string[]
): Promise<number> {
  return invoke('dialog_message_box', { type, title, message, buttons });
}

export async function openExternal(url: string): Promise<void> {
  return invoke('shell_open', { url });
}

export async function getAppVersion(): Promise<string> {
  return invoke('app_get_version');
}

export async function checkForUpdates(): Promise<{ available: boolean; version?: string; notes?: string }> {
  return invoke('app_check_updates');
}

export async function installUpdate(): Promise<void> {
  return invoke('app_install_update');
}

// ============================================
// SEGURANÇA / CREDENCIAIS
// ============================================

export async function storeCredential(name: string, secret: string): Promise<void> {
  return invoke('security_store_credential', { name, secret });
}

export async function getCredential(name: string): Promise<string | null> {
  return invoke('security_get_credential', { name });
}

export async function deleteCredential(name: string): Promise<void> {
  return invoke('security_delete_credential', { name });
}

export async function listCredentials(prefix?: string): Promise<string[]> {
  return invoke('security_list_credentials', { prefix });
}

// ============================================
// UTILITÁRIOS DE ERRO
// ============================================

export class TauriError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly originalError?: unknown
  ) {
    super(message);
    this.name = 'TauriError';
  }
}

export function handleTauriError(error: unknown): TauriError {
  if (error instanceof TauriError) return error;
  if (error instanceof Error) {
    return new TauriError(error.message, undefined, error);
  }
  return new TauriError(String(error));
}

export async function safeInvoke<T>(fn: () => Promise<T>): Promise<{ data?: T; error?: TauriError }> {
  try {
    const data = await fn();
    return { data };
  } catch (error) {
    return { error: handleTauriError(error) };
  }
}

// ============================================
// HOOKS PARA REACT QUERY / SWR (opcional)
// ============================================

/*
// Exemplo de uso com React Query:
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useConversations() {
  return useQuery({
    queryKey: ['conversations'],
    queryFn: listConversations,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, identity, reasoning }: { title: string; identity: ModelIdentity; reasoning: ReasoningLevel }) =>
      createConversation(title, identity, reasoning),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}
*/