// ============================================
// TIPOS CENTRAIS DO TREMOX DESKTOP
// ============================================

// --- Identidades de IA ---
export type ModelIdentity = 'vex' | 'modus' | 'nyx';

export interface ModelIdentityConfig {
  identity: ModelIdentity;
  providerId: string;
  modelId: string;
  reasoningLevel: ReasoningLevel;
  displayName: string;
  description: string;
  defaultReasoning: ReasoningLevel;
}

export const MODEL_IDENTITIES: Record<ModelIdentity, Omit<ModelIdentityConfig, 'providerId' | 'modelId' | 'reasoningLevel'>> = {
  vex: {
    identity: 'vex',
    displayName: 'Vex',
    description: 'Tarefas simples, perguntas rápidas, pequenas correções. Baixo custo.',
    defaultReasoning: 'flash',
  },
  modus: {
    identity: 'modus',
    displayName: 'Modus',
    description: 'Programação intermediária, análises completas, resolução de problemas.',
    defaultReasoning: 'light',
  },
  nyx: {
    identity: 'nyx',
    displayName: 'Nyx',
    description: 'Tarefas complexas, raciocínio aprofundado, arquitetura de software.',
    defaultReasoning: 'deep',
  },
};

// --- Níveis de Raciocínio ---
export type ReasoningLevel = 'flash' | 'light' | 'deep' | 'ultra' | 'studiomax';

export interface ReasoningLevelConfig {
  level: ReasoningLevel;
  label: string;
  description: string;
  icon: string;
  supportedBy: string[]; // provider names that support this level
}

export const REASONING_LEVELS: Record<ReasoningLevel, ReasoningLevelConfig> = {
  flash: {
    level: 'flash',
    label: 'Flash',
    description: 'Resposta imediata, sem raciocínio explícito',
    icon: 'zap',
    supportedBy: ['openai', 'anthropic', 'gemini', 'openrouter', 'groq', 'nim', 'cloudflare'],
  },
  light: {
    level: 'light',
    label: 'Light',
    description: 'Raciocínio leve, alguns passos',
    icon: 'cpu',
    supportedBy: ['openai', 'anthropic', 'gemini', 'openrouter'],
  },
  deep: {
    level: 'deep',
    label: 'Deep',
    description: 'Raciocínio profundo, múltiplos passos',
    icon: 'brain',
    supportedBy: ['openai', 'anthropic', 'gemini', 'openrouter'],
  },
  ultra: {
    level: 'ultra',
    label: 'Ultra',
    description: 'Raciocínio máximo, extensivo (modelos premium)',
    icon: 'sparkles',
    supportedBy: ['openai', 'anthropic', 'gemini', 'openrouter'],
  },
  studiomax: {
    level: 'studiomax',
    label: 'StudioMax',
    description: 'Raciocínio máximo exclusivo do Studio (32k+ tokens)',
    icon: 'terminal',
    supportedBy: ['anthropic', 'gemini', 'openrouter'],
  },
};

// --- Provedores ---
export type ProviderName = 'openai' | 'anthropic' | 'gemini' | 'nim' | 'openrouter' | 'groq' | 'cloudflare';

export interface ProviderInfo {
  id: string;
  name: ProviderName;
  displayName: string;
  description: string;
  icon: string;
  baseUrl?: string;
  requiresApiKey: boolean;
  supportsStreaming: boolean;
  supportsReasoning: boolean;
  modelsEndpoint: string;
  chatEndpoint: string;
  authHeader: string; // 'Authorization: Bearer' or 'x-api-key' etc.
}

export const PROVIDERS: Record<ProviderName, ProviderInfo> = {
  openai: {
    id: 'openai',
    name: 'openai',
    displayName: 'OpenAI',
    description: 'GPT-4o, GPT-4, o1, o3-mini',
    icon: 'brain-circuit',
    baseUrl: 'https://api.openai.com/v1',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: true,
    modelsEndpoint: '/models',
    chatEndpoint: '/chat/completions',
    authHeader: 'Authorization: Bearer',
  },
  anthropic: {
    id: 'anthropic',
    name: 'anthropic',
    displayName: 'Anthropic',
    description: 'Claude 3.5 Sonnet, Opus, Haiku',
    icon: 'cpu',
    baseUrl: 'https://api.anthropic.com/v1',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: true,
    modelsEndpoint: '/models',
    chatEndpoint: '/messages',
    authHeader: 'x-api-key',
  },
  gemini: {
    id: 'gemini',
    name: 'gemini',
    displayName: 'Google Gemini',
    description: 'Gemini 1.5 Pro, Flash, 2.0',
    icon: 'sparkles',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: true,
    modelsEndpoint: '/models',
    chatEndpoint: '/models/{model}:generateContent',
    authHeader: 'x-goog-api-key',
  },
  nim: {
    id: 'nim',
    name: 'nim',
    displayName: 'NVIDIA NIM',
    description: 'Modelos otimizados NVIDIA (Llama, Nemotron)',
    icon: 'cube',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: false,
    modelsEndpoint: '/models',
    chatEndpoint: '/chat/completions',
    authHeader: 'Authorization: Bearer',
  },
  openrouter: {
    id: 'openrouter',
    name: 'openrouter',
    displayName: 'OpenRouter',
    description: 'Acesso a 100+ modelos via API unificada',
    icon: 'git-branch',
    baseUrl: 'https://openrouter.ai/api/v1',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: true,
    modelsEndpoint: '/models',
    chatEndpoint: '/chat/completions',
    authHeader: 'Authorization: Bearer',
  },
  groq: {
    id: 'groq',
    name: 'groq',
    displayName: 'Groq',
    description: 'Inferência ultra-rápida (Llama, Mixtral, Gemma)',
    icon: 'zap',
    baseUrl: 'https://api.groq.com/openai/v1',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: false,
    modelsEndpoint: '/models',
    chatEndpoint: '/chat/completions',
    authHeader: 'Authorization: Bearer',
  },
  cloudflare: {
    id: 'cloudflare',
    name: 'cloudflare',
    displayName: 'Cloudflare Workers AI',
    description: 'Modelos serverless na edge',
    icon: 'cloud',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsReasoning: false,
    modelsEndpoint: '/models',
    chatEndpoint: '/run/{model}',
    authHeader: 'Authorization: Bearer',
  },
};

// --- Modelos ---
export interface ModelInfo {
  id: string;
  name: string;
  provider: ProviderName;
  displayName: string;
  description?: string;
  contextWindow: number;
  maxOutputTokens: number;
  supportsReasoning: boolean;
  reasoningLevels: ReasoningLevel[];
  pricing?: {
    inputPer1k: number;
    outputPer1k: number;
    currency: string;
  };
  capabilities: ModelCapability[];
  isDeprecated?: boolean;
}

export type ModelCapability = 
  | 'chat' 
  | 'completion' 
  | 'vision' 
  | 'function-calling' 
  | 'reasoning' 
  | 'json-mode' 
  | 'parallel-tools';

// --- Chat & Conversas ---
export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  reasoning?: string; // Para reasoning levels
  modelUsed?: string;
  providerUsed?: string;
  tokensInput?: number;
  tokensOutput?: number;
  costNexos?: number;
  costExosProvider?: string;
  costExosAmount?: number;
  createdAt: number;
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  toolCallId?: string; // Para mensagens de tool result
  attachments?: Attachment[];
  finishReason?: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface Conversation {
  id: string;
  title: string;
  modelIdentity: ModelIdentity;
  reasoningLevel: ReasoningLevel;
  createdAt: number;
  updatedAt: number;
  projectPath?: string; // Para Studio
  messageCount: number;
  lastMessagePreview?: string;
}

export interface ChatRequest {
  conversationId: string;
  message: string;
  modelIdentity: ModelIdentity;
  reasoningLevel: ReasoningLevel;
  attachments?: Attachment[];
  systemPrompt?: string;
}

export interface ChatResponse {
  id: string;
  content: string;
  reasoning?: string;
  modelUsed: string;
  providerUsed: string;
  tokensInput: number;
  tokensOutput: number;
  finishReason: 'stop' | 'length' | 'tool_calls' | 'error' | 'cancelled';
  toolCalls?: ToolCall[];
}

export interface ChatChunk {
  id: string;
  delta: string;
  reasoningDelta?: string;
  finishReason?: 'stop' | 'length' | 'tool_calls' | 'error' | 'cancelled';
  tokensInput?: number;
  tokensOutput?: number;
  toolCalls?: ToolCall[];
}

export interface Attachment {
  id: string;
  type: 'image' | 'file' | 'code';
  name: string;
  content: string; // base64 ou texto
  mimeType?: string;
  size: number;
}

// --- Configurações ---
export interface Settings {
  // Geral
  language: string;
  autoStart: boolean;
  checkUpdates: boolean;
  
  // Aparência
  theme: 'dark' | 'light' | 'system';
  fontSize: number;
  fontFamily: string;
  density: 'compact' | 'comfortable' | 'spacious';
  animations: boolean;
  
  // Modelos
  modelIdentities: Record<ModelIdentity, ModelIdentityConfig>;
  
  // Pensamento
  defaultReasoningLevel: ReasoningLevel;
  studioMaxEnabled: boolean;
  
  // Studio
  studioAllowlist: string[];
  studioAutoSave: boolean;
  studioTerminalShell: string;
  studioAgentConfig: StudioAgentConfig;
  
  // Notificações
  notificationsEnabled: boolean;
  notificationSound: boolean;
  desktopNotifications: boolean;
  
  // Privacidade
  telemetryEnabled: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  dataRetentionDays: number;
  
  // Nexos/Exos
  nexosRates: NexosRate[];
  exosAutoCheck: boolean;
  exosCheckInterval: number; // minutes
}

export interface StudioAgentConfig {
  maxIterations: number;
  maxFileReads: number;
  maxFileWrites: number;
  requireConfirmationFor: string[];
  allowedCommands: string[];
  timeoutMs: number;
}

export interface NexosRate {
  id: string;
  providerName: string;
  modelName: string;
  inputCostPer1k: number;
  outputCostPer1k: number;
  currency: string;
  updatedAt: number;
}

// --- Consumo (Nexos/Exos) ---
export interface NexosConsumption {
  id: string;
  conversationId?: string;
  messageId?: string;
  modelIdentity: ModelIdentity;
  modelName: string;
  providerName: string;
  tokensInput: number;
  tokensOutput: number;
  cost: number;
  timestamp: number;
}

export interface ExosConsumption {
  id: string;
  providerName: string;
  balanceAvailable?: number;
  balanceUsed?: number;
  limitTotal?: number;
  percentageUsed?: number;
  lastCheckedAt: number;
  rawResponse?: string;
  error?: string;
}

export interface NexosSummary {
  totalBalance: number;
  totalSpent: number;
  remainingBalance: number;
  byModel: Record<string, { spent: number; tokens: number; calls: number }>;
  byProvider: Record<string, { spent: number; tokens: number; calls: number }>;
  byIdentity: Record<ModelIdentity, { spent: number; tokens: number; calls: number }>;
  recentHistory: NexosConsumption[];
}

// --- Studio ---
export interface Project {
  id: string;
  path: string;
  name: string;
  lastOpenedAt: number;
  language?: string;
  framework?: string;
  gitEnabled: boolean;
}

export interface FileTreeNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
  isOpen?: boolean;
  isSelected?: boolean;
  size?: number;
  modifiedAt?: number;
}

export interface TerminalSession {
  id: string;
  projectId: string;
  shell: string;
  cwd: string;
  cols: number;
  rows: number;
}

export interface CommandOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
  duration: number;
}

export interface AgentAction {
  id: string;
  type: 'read' | 'write' | 'edit' | 'list' | 'run' | 'search' | 'diagnostics';
  description: string;
  parameters: Record<string, unknown>;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  result?: unknown;
  error?: string;
  requiresConfirmation: boolean;
  confirmed?: boolean;
  startedAt: number;
  completedAt?: number;
}

export interface AgentTurn {
  id: string;
  conversationId: string;
  userMessage: string;
  actions: AgentAction[];
  summary: string;
  startedAt: number;
  completedAt?: number;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
}

// --- UI State ---
export interface SidebarSection {
  id: 'chat' | 'studio' | 'settings' | 'providers';
  label: string;
  icon: string;
  badge?: number;
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  { id: 'chat', label: 'Chat', icon: 'message-square' },
  { id: 'studio', label: 'Studio', icon: 'terminal' },
  { id: 'settings', label: 'Configurações', icon: 'settings' },
  { id: 'providers', label: 'Provedores', icon: 'server' },
];

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
  action?: { label: string; onClick: () => void };
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
}

// --- Tauri Commands Types ---
export interface TauriCommandResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// --- Database Types ---
export interface DbConversation {
  id: string;
  title: string;
  model_identity: ModelIdentity;
  reasoning_level: ReasoningLevel;
  created_at: number;
  updated_at: number;
  project_path?: string;
}

export interface DbMessage {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  reasoning?: string;
  model_used?: string;
  provider_used?: string;
  tokens_input?: number;
  tokens_output?: number;
  cost_nexos?: number;
  cost_exos_provider?: string;
  cost_exos_amount?: number;
  created_at: number;
  is_streaming: number; // SQLite boolean
}

export interface DbProvider {
  id: string;
  name: ProviderName;
  display_name: string;
  api_key_credential_name: string;
  base_url?: string;
  is_active: number;
  models_cache?: string;
  last_validated_at?: number;
  created_at: number;
}

export interface DbModelIdentity {
  identity: ModelIdentity;
  provider_id: string;
  model_id: string;
  reasoning_level: ReasoningLevel;
  updated_at: number;
}

export interface DbRecentProject {
  id: string;
  path: string;
  name: string;
  last_opened_at: number;
}

export interface DbNexosConsumption {
  id: string;
  conversation_id?: string;
  message_id?: string;
  model_identity: ModelIdentity;
  model_name: string;
  provider_name: string;
  tokens_input: number;
  tokens_output: number;
  cost: number;
  timestamp: number;
}

export interface DbExosConsumption {
  id: string;
  provider_name: string;
  balance_available?: number;
  balance_used?: number;
  limit_total?: number;
  percentage_used?: number;
  last_checked_at: number;
  raw_response?: string;
}

export interface DbNexosRate {
  id: string;
  provider_name: string;
  model_name: string;
  input_cost_per_1k: number;
  output_cost_per_1k: number;
  currency: string;
  updated_at: number;
}

export interface DbSettings {
  key: string;
  value: string;
  updated_at: number;
}