// ============================================
// STORES ZUSTAND - ESTADO GLOBAL DO TREMOX
// ============================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  ModelIdentity,
  ReasoningLevel,
  ProviderName,
  Conversation,
  Message,
  Settings,
  ProviderInfo,
  ModelInfo,
  ModelIdentityConfig,
  Project,
  FileTreeNode,
  AgentAction,
  AgentTurn,
  Toast,
  SidebarSection,
  NexosSummary,
  ExosConsumption,
  Attachment,
} from '../types';
import { MODEL_IDENTITIES, REASONING_LEVELS, PROVIDERS, SIDEBAR_SECTIONS } from '../types';
import { generateConversationId, generateMessageId, generateProjectId, generateId, formatTimestamp } from '../utils';

// ============================================
// STORE DE CONFIGURACOES
// ============================================

const DEFAULT_SETTINGS: Settings = {
  language: 'pt-BR',
  autoStart: false,
  checkUpdates: true,
  theme: 'dark',
  fontSize: 14,
  fontFamily: 'Inter',
  density: 'comfortable',
  animations: true,
  modelIdentities: {
    vex: { ...MODEL_IDENTITIES.vex, providerId: '', modelId: '', reasoningLevel: 'flash' },
    modus: { ...MODEL_IDENTITIES.modus, providerId: '', modelId: '', reasoningLevel: 'light' },
    nyx: { ...MODEL_IDENTITIES.nyx, providerId: '', modelId: '', reasoningLevel: 'deep' },
  },
  defaultReasoningLevel: 'light',
  studioMaxEnabled: true,
  studioAllowlist: ['npm', 'yarn', 'pnpm', 'bun', 'cargo', 'git', 'node', 'python', 'python3', 'pip', 'uv'],
  studioAutoSave: true,
  studioTerminalShell: 'powershell',
  studioAgentConfig: {
    maxIterations: 10,
    maxFileReads: 20,
    maxFileWrites: 10,
    requireConfirmationFor: ['rm', 'rmdir', 'del', 'format', 'reset --hard', 'push --force', 'clean -fd'],
    allowedCommands: ['ls', 'dir', 'cat', 'type', 'head', 'tail', 'grep', 'find', 'git status', 'git diff', 'git log', 'npm test', 'npm run build', 'cargo test', 'cargo build', 'python -m pytest'],
    timeoutMs: 120000,
  },
  notificationsEnabled: true,
  notificationSound: true,
  desktopNotifications: false,
  telemetryEnabled: false,
  logLevel: 'info',
  dataRetentionDays: 90,
  nexosRates: [],
  exosAutoCheck: true,
  exosCheckInterval: 60,
};

interface SettingsState {
  settings: Settings;
  isLoading: boolean;
  error: string | null;
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<void>;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  updateModelIdentity: (identity: ModelIdentity, config: Partial<ModelIdentityConfig>) => void;
  resetSettings: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      isLoading: false,
      error: null,
      loadSettings: async () => {
        set({ isLoading: true, error: null });
        try {
          const saved = await invoke<Settings>('settings_get_all');
          set({ settings: { ...DEFAULT_SETTINGS, ...saved }, isLoading: false });
        } catch (error) {
          set({ error: String(error), isLoading: false });
        }
      },
      saveSettings: async () => {
        set({ isLoading: true, error: null });
        try {
          await invoke('settings_set_all', { settings: get().settings });
          set({ isLoading: false });
        } catch (error) {
          set({ error: String(error), isLoading: false });
        }
      },
      updateSetting: (key, value) => {
        set(state => ({ settings: { ...state.settings, [key]: value } }));
      },
      updateModelIdentity: (identity, config) => {
        set(state => ({
          settings: {
            ...state.settings,
            modelIdentities: {
              ...state.settings.modelIdentities,
              [identity]: { ...state.settings.modelIdentities[identity], ...config },
            },
          },
        }));
      },
      resetSettings: () => set({ settings: DEFAULT_SETTINGS }),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'tremox-settings',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ settings: state.settings }),
    }
  )
);

// ============================================
// STORE DE CHAT
// ============================================

interface ChatState {
  conversations: Conversation[];
  currentConversationId: string | null;
  messages: Record<string, Message[]>;
  isGenerating: boolean;
  currentStreamingMessageId: string | null;
  abortController: AbortController | null;
  selectedIdentity: ModelIdentity;
  selectedReasoning: ReasoningLevel;
  attachments: Attachment[];
  inputValue: string;
  loadConversations: () => Promise<void>;
  createConversation: (title?: string, identity?: ModelIdentity, reasoning?: ReasoningLevel) => Promise<Conversation>;
  deleteConversation: (id: string) => Promise<void>;
  setCurrentConversation: (id: string | null) => void;
  loadMessages: (conversationId: string) => Promise<void>;
  sendMessage: (content: string, attachments?: Attachment[]) => Promise<void>;
  cancelGeneration: () => Promise<void>;
  addMessage: (conversationId: string, message: Omit<Message, 'id' | 'createdAt'>) => Message;
  updateMessage: (conversationId: string, messageId: string, updates: Partial<Message>) => void;
  appendToMessage: (conversationId: string, messageId: string, delta: string) => void;
  setStreaming: (conversationId: string, messageId: string, isStreaming: boolean) => void;
  setSelectedIdentity: (identity: ModelIdentity) => void;
  setSelectedReasoning: (reasoning: ReasoningLevel) => void;
  addAttachment: (attachment: Attachment) => void;
  removeAttachment: (id: string) => void;
  clearAttachments: () => void;
  setInputValue: (value: string) => void;
  clearInput: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      currentConversationId: null,
      messages: {},
      isGenerating: false,
      currentStreamingMessageId: null,
      abortController: null,
      selectedIdentity: 'modus',
      selectedReasoning: 'light',
      attachments: [],
      inputValue: '',
      loadConversations: async () => {
        const conversations = await invoke<Conversation[]>('conversation_list');
        set({ conversations });
      },
      createConversation: async (title = 'Nova conversa', identity = 'modus', reasoning = 'light') => {
        const conversation = await invoke<Conversation>('conversation_create', { 
          title, 
          modelIdentity: identity, 
          reasoningLevel: reasoning 
        });
        set(state => ({
          conversations: [conversation, ...state.conversations],
          currentConversationId: conversation.id,
        }));
        return conversation;
      },
      deleteConversation: async (id) => {
        await invoke('conversation_delete', { id });
        set(state => ({
          conversations: state.conversations.filter(c => c.id !== id),
          messages: Object.fromEntries(
            Object.entries(state.messages).filter(([key]) => key !== id)
          ),
          currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
        }));
      },
      setCurrentConversation: (id) => {
        set({ currentConversationId: id });
        if (id && !get().messages[id]) {
          get().loadMessages(id);
        }
      },
      loadMessages: async (conversationId) => {
        const messages = await invoke<Message[]>('message_list', { conversationId });
        set(state => ({ messages: { ...state.messages, [conversationId]: messages } }));
      },
      sendMessage: async (content, attachments = []) => {
        const { currentConversationId, selectedIdentity, selectedReasoning } = get();
        if (!currentConversationId) {
          await get().createConversation();
        }
        const conversationId = get().currentConversationId!;
        const userMessage = get().addMessage(conversationId, {
          conversationId,
          role: 'user',
          content,
          attachments: attachments.length > 0 ? attachments : undefined,
        });
        const assistantMessage = get().addMessage(conversationId, {
          conversationId,
          role: 'assistant',
          content: '',
          isStreaming: true,
        });
        const abortController = new AbortController();
        set({ 
          isGenerating: true, 
          currentStreamingMessageId: assistantMessage.id,
          attachments: [],
          inputValue: '',
          abortController,
        });
        try {
          const unlisten = await listen('chat_chunk', (event: any) => {
            if (event.payload.message_id === assistantMessage.id) {
              if (event.payload.delta) {
                get().appendToMessage(conversationId, assistantMessage.id, event.payload.delta);
              }
              if (event.payload.reasoning_delta) {
                get().updateMessage(conversationId, assistantMessage.id, {
                  reasoning: (get().messages[conversationId]?.find(m => m.id === assistantMessage.id)?.reasoning || '') + event.payload.reasoning_delta
                });
              }
            }
          });
          const unlistenEnd = await listen('chat_stream_end', (event: any) => {
            if (event.payload.conversationId === conversationId) {
              unlisten();
              unlistenEnd();
              const finishReason = event.payload.finish_reason || 'stop';
              const error = event.payload.error;
              get().updateMessage(conversationId, assistantMessage.id, {
                isStreaming: false,
                finishReason: error ? 'error' : finishReason,
              });
              set({ isGenerating: false, currentStreamingMessageId: null, abortController: null });
            }
          });
          await invoke('chat_stream_message', {
            conversationId,
            message: content,
            modelIdentity: selectedIdentity,
            reasoningLevel: selectedReasoning,
          });
        } catch (error) {
          get().updateMessage(conversationId, assistantMessage.id, {
            isStreaming: false,
            content: `Erro: ${String(error)}`,
            finishReason: 'error',
          });
          set({ isGenerating: false, currentStreamingMessageId: null, abortController: null });
        }
      },
      cancelGeneration: async () => {
        const { currentConversationId, currentStreamingMessageId } = get();
        if (currentConversationId) {
          await invoke('chat_cancel_generation', { conversationId: currentConversationId });
        }
        if (currentConversationId && currentStreamingMessageId) {
          get().updateMessage(currentConversationId, currentStreamingMessageId, {
            isStreaming: false,
            content: (get().messages[currentConversationId]?.find(m => m.id === currentStreamingMessageId)?.content || '') + '\n\n*[Geracao cancelada]*',
            finishReason: 'cancelled',
          });
        }
        set({ isGenerating: false, currentStreamingMessageId: null, abortController: null });
      },
      addMessage: (conversationId, message) => {
        const newMessage: Message = {
          ...message,
          id: generateMessageId(),
          createdAt: Date.now(),
        };
        set(state => ({
          messages: {
            ...state.messages,
            [conversationId]: [...(state.messages[conversationId] || []), newMessage],
          },
          conversations: state.conversations.map(c => 
            c.id === conversationId 
              ? { ...c, messageCount: c.messageCount + 1, updatedAt: Date.now(), lastMessagePreview: message.content.slice(0, 100) }
              : c
          ),
        }));
        return newMessage;
      },
      updateMessage: (conversationId, messageId, updates) => {
        set(state => ({
          messages: {
            ...state.messages,
            [conversationId]: state.messages[conversationId]?.map(m => 
              m.id === messageId ? { ...m, ...updates } : m
            ) || [],
          },
        }));
      },
      appendToMessage: (conversationId, messageId, delta) => {
        set(state => ({
          messages: {
            ...state.messages,
            [conversationId]: state.messages[conversationId]?.map(m => 
              m.id === messageId ? { ...m, content: m.content + delta } : m
            ) || [],
          },
        }));
      },
      setStreaming: (conversationId, messageId, isStreaming) => {
        get().updateMessage(conversationId, messageId, { isStreaming });
      },
      setSelectedIdentity: (identity) => set({ selectedIdentity: identity }),
      setSelectedReasoning: (reasoning) => set({ selectedReasoning: reasoning }),
      addAttachment: (attachment) => set(state => ({ attachments: [...state.attachments, attachment] })),
      removeAttachment: (id) => set(state => ({ attachments: state.attachments.filter(a => a.id !== id) })),
      clearAttachments: () => set({ attachments: [] }),
      setInputValue: (value) => set({ inputValue: value }),
      clearInput: () => set({ inputValue: '' }),
    }),
    {
      name: 'tremox-chat-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        selectedIdentity: state.selectedIdentity,
        selectedReasoning: state.selectedReasoning,
        inputValue: state.inputValue,
      }),
    }
  )
);

// ============================================
// STORE DE PROVEDORES
// ============================================

interface ProvidersState {
  providers: ProviderInfo[];
  models: Record<string, ModelInfo[]>;
  isValidating: Record<string, boolean>;
  validationErrors: Record<string, string>;
  addProvider: (provider: ProviderName, apiKey: string) => Promise<void>;
  removeProvider: (providerId: string) => Promise<void>;
  validateProvider: (providerId: string) => Promise<boolean>;
  loadModels: (providerId: string) => Promise<void>;
  setModels: (providerId: string, models: ModelInfo[]) => void;
  getProvider: (providerId: string) => ProviderInfo | undefined;
  getModels: (providerId: string) => ModelInfo[];
}

export const useProvidersStore = create<ProvidersState>((set, get) => ({
  providers: [],
  models: {},
  isValidating: {},
  validationErrors: {},
  addProvider: async (providerName, apiKey) => {
    const result = await invoke<{ providerId: string; provider: ProviderInfo }>('provider_add', { name: providerName, apiKey });
    set(state => ({ providers: [...state.providers, result.provider] }));
    await get().loadModels(result.providerId);
  },
  removeProvider: async (providerId) => {
    await invoke('provider_remove', { providerId });
    set(state => ({
      providers: state.providers.filter(p => p.id !== providerId),
      models: Object.fromEntries(
        Object.entries(state.models).filter(([key]) => !key.startsWith(providerId))
      ),
    }));
  },
  validateProvider: async (providerId) => {
    set(state => ({
      isValidating: { ...state.isValidating, [providerId]: true },
      validationErrors: { ...state.validationErrors, [providerId]: '' },
    }));
    try {
      await invoke('provider_validate', { providerId });
      set(state => ({ isValidating: { ...state.isValidating, [providerId]: false } }));
      return true;
    } catch (error) {
      set(state => ({
        isValidating: { ...state.isValidating, [providerId]: false },
        validationErrors: { ...state.validationErrors, [providerId]: String(error) },
      }));
      return false;
    }
  },
  loadModels: async (providerId) => {
    try {
      const models = await invoke<ModelInfo[]>('provider_list_models', { providerId });
      get().setModels(providerId, models);
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  },
  setModels: (providerId, models) => {
    set(state => ({ models: { ...state.models, [providerId]: models } }));
  },
  getProvider: (providerId) => get().providers.find(p => p.id === providerId),
  getModels: (providerId) => get().models[providerId] || [],
}));

// ============================================
// STORE DO STUDIO
// ============================================

interface StudioState {
  recentProjects: Project[];
  currentProject: Project | null;
  fileTree: FileTreeNode[];
  openFiles: Map<string, { content: string; isDirty: boolean; language: string }>;
  activeFileId: string | null;
  terminalSessions: Map<string, { projectId: string; shell: string; cwd: string }>;
  activeTerminalId: string | null;
  agentTurns: AgentTurn[];
  currentAgentTurn: AgentTurn | null;
  agentActions: AgentAction[];
  isAgentRunning: boolean;
  sidebarWidth: number;
  terminalHeight: number;
  showFileTree: boolean;
  showTerminal: boolean;
  showAgentChat: boolean;
  loadRecentProjects: () => Promise<void>;
  openProject: (path: string) => Promise<Project>;
  closeProject: () => void;
  loadFileTree: (path: string) => Promise<void>;
  readFile: (path: string) => Promise<string>;
  writeFile: (path: string, content: string) => Promise<void>;
  deleteFile: (path: string) => Promise<void>;
  renameFile: (oldPath: string, newPath: string) => Promise<void>;
  createFile: (path: string, content?: string) => Promise<void>;
  createDirectory: (path: string) => Promise<void>;
  openFile: (path: string) => void;
  closeFile: (fileId: string) => void;
  setActiveFile: (fileId: string | null) => void;
  updateFileContent: (fileId: string, content: string) => void;
  saveFile: (fileId: string) => Promise<void>;
  saveAllFiles: () => Promise<void>;
  createTerminal: (projectId: string, shell?: string) => string;
  closeTerminal: (terminalId: string) => void;
  setActiveTerminal: (terminalId: string | null) => void;
  runCommand: (terminalId: string, command: string) => Promise<{ stdout: string; stderr: string; exitCode: number }>;
  startAgentTurn: (userMessage: string) => Promise<void>;
  cancelAgentTurn: () => Promise<void>;
  addAgentAction: (action: Omit<AgentAction, 'id' | 'startedAt'>) => AgentAction;
  updateAgentAction: (actionId: string, updates: Partial<AgentAction>) => void;
  setSidebarWidth: (width: number) => void;
  setTerminalHeight: (height: number) => void;
  toggleFileTree: () => void;
  toggleTerminal: () => void;
  toggleAgentChat: () => void;
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set, get) => ({
      recentProjects: [],
      currentProject: null,
      fileTree: [],
      openFiles: new Map(),
      activeFileId: null,
      terminalSessions: new Map(),
      activeTerminalId: null,
      agentTurns: [],
      currentAgentTurn: null,
      agentActions: [],
      isAgentRunning: false,
      sidebarWidth: 280,
      terminalHeight: 200,
      showFileTree: true,
      showTerminal: true,
      showAgentChat: true,
      loadRecentProjects: async () => {
        const projects = await invoke<Project[]>('studio_list_recent_projects');
        set({ recentProjects: projects });
      },
      openProject: async (path) => {
        const project = await invoke<Project>('studio_open_project', { path });
        const newState = {
          currentProject: project,
          recentProjects: [
            project,
            ...get().recentProjects.filter(p => p.path !== path),
          ].slice(0, 10),
          fileTree: [] as FileTreeNode[],
          openFiles: new Map<string, { content: string; isDirty: boolean; language: string }>(),
          activeFileId: null as string | null,
        };
        set(newState);
        await get().loadFileTree(path);
        await invoke('studio_add_recent_project', { project });
        return project;
      },
      closeProject: () => {
        set({
          currentProject: null,
          fileTree: [],
          openFiles: new Map(),
          activeFileId: null,
          terminalSessions: new Map(),
          activeTerminalId: null,
          agentTurns: [],
          currentAgentTurn: null,
          agentActions: [],
          isAgentRunning: false,
        });
      },
      loadFileTree: async (path) => {
        const tree = await invoke<FileTreeNode[]>('studio_list_files', { path });
        set({ fileTree: tree });
      },
      readFile: async (path) => {
        return await invoke<string>('studio_read_file', { path });
      },
      writeFile: async (path, content) => {
        await invoke('studio_write_file', { path, content });
      },
      deleteFile: async (path) => {
        await invoke('studio_delete_file', { path });
      },
      renameFile: async (oldPath, newPath) => {
      },
      createFile: async (path, content = '') => {
        await get().writeFile(path, content);
      },
      createDirectory: async (path) => {
      },
      openFile: (path) => {
        const fileId = path;
        const { openFiles, activeFileId } = get();
        if (openFiles.has(fileId)) {
          set({ activeFileId: fileId });
          return;
        }
        const content = '';
        const language = path.split('.').pop() || 'plaintext';
        const newOpenFiles = new Map(openFiles);
        newOpenFiles.set(fileId, { content, isDirty: false, language });
        set({ openFiles: newOpenFiles, activeFileId: fileId });
      },
      closeFile: (fileId) => {
        set(state => {
          const newOpenFiles = new Map(state.openFiles);
          newOpenFiles.delete(fileId);
          return {
            openFiles: newOpenFiles,
            activeFileId: state.activeFileId === fileId ? null : state.activeFileId,
          };
        });
      },
      setActiveFile: (fileId) => set({ activeFileId: fileId }),
      updateFileContent: (fileId, content) => {
        set(state => {
          const newOpenFiles = new Map(state.openFiles);
          const file = newOpenFiles.get(fileId);
          if (file) {
            newOpenFiles.set(fileId, { ...file, content, isDirty: true });
          }
          return { openFiles: newOpenFiles };
        });
      },
      saveFile: async (fileId) => {
        const { openFiles, currentProject } = get();
        const file = openFiles.get(fileId);
        if (!file || !currentProject || !file.isDirty) return;
        await get().writeFile(fileId, file.content);
        set(state => {
          const newOpenFiles = new Map(state.openFiles);
          newOpenFiles.set(fileId, { ...file, isDirty: false });
          return { openFiles: newOpenFiles };
        });
      },
      saveAllFiles: async () => {
        const { openFiles } = get();
        for (const [fileId, file] of openFiles) {
          if (file.isDirty) {
            await get().writeFile(fileId, file.content);
          }
        }
        set(state => {
          const newOpenFiles = new Map(state.openFiles);
          for (const [fileId, file] of newOpenFiles) {
            if (file.isDirty) {
              newOpenFiles.set(fileId, { ...file, isDirty: false });
            }
          }
          return { openFiles: newOpenFiles };
        });
      },
      createTerminal: (projectId, shell = 'powershell') => {
        const terminalId = generateId('term');
        set(state => {
          const newSessions = new Map(state.terminalSessions);
          newSessions.set(terminalId, { projectId, shell, cwd: state.currentProject?.path || '' });
          return { terminalSessions: newSessions, activeTerminalId: terminalId };
        });
        return terminalId;
      },
      closeTerminal: (terminalId) => {
        set(state => {
          const newSessions = new Map(state.terminalSessions);
          newSessions.delete(terminalId);
          return {
            terminalSessions: newSessions,
            activeTerminalId: state.activeTerminalId === terminalId ? null : state.activeTerminalId,
          };
        });
      },
      setActiveTerminal: (terminalId) => set({ activeTerminalId: terminalId }),
      runCommand: async (terminalId, command) => {
        const { currentProject } = get();
        const cwd = currentProject?.path || '';
        return await invoke<{ stdout: string; stderr: string; exitCode: number }>('studio_run_command', { command, cwd, requiresConfirmation: false });
      },
      startAgentTurn: async (userMessage) => {
        const { currentProject } = get();
        if (!currentProject) return;
        const turnId = await invoke<string>('agent_start_turn', { 
          conversationId: '',
          userMessage 
        });
        const turn: AgentTurn = {
          id: turnId,
          conversationId: '',
          userMessage,
          actions: [],
          summary: '',
          startedAt: Date.now(),
          status: 'running',
        };
        set({ 
          currentAgentTurn: turn, 
          agentTurns: [turn, ...get().agentTurns],
          isAgentRunning: true,
          agentActions: [],
        });
      },
      cancelAgentTurn: async () => {
        const { currentAgentTurn } = get();
        if (currentAgentTurn) {
          await invoke('agent_cancel_turn', { turnId: currentAgentTurn.id });
        }
        set(state => ({
          currentAgentTurn: state.currentAgentTurn 
            ? { ...state.currentAgentTurn, status: 'cancelled' as const, completedAt: Date.now() }
            : null,
          isAgentRunning: false,
        }));
      },
      addAgentAction: (action) => {
        const newAction: AgentAction = {
          ...action,
          id: generateId('action'),
          startedAt: Date.now(),
        };
        set(state => ({ agentActions: [...state.agentActions, newAction] }));
        return newAction;
      },
      updateAgentAction: (actionId, updates) => {
        set(state => ({
          agentActions: state.agentActions.map(a => 
            a.id === actionId ? { ...a, ...updates } : a
          ),
        }));
      },
      setSidebarWidth: (width) => set({ sidebarWidth: Math.max(200, Math.min(500, width)) }),
      setTerminalHeight: (height) => set({ terminalHeight: Math.max(100, Math.min(500, height)) }),
      toggleFileTree: () => set(state => ({ showFileTree: !state.showFileTree })),
      toggleTerminal: () => set(state => ({ showTerminal: !state.showTerminal })),
      toggleAgentChat: () => set(state => ({ showAgentChat: !state.showAgentChat })),
    }),
    {
      name: 'tremox-studio-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sidebarWidth: state.sidebarWidth,
        terminalHeight: state.terminalHeight,
        showFileTree: state.showFileTree,
        showTerminal: state.showTerminal,
        showAgentChat: state.showAgentChat,
        recentProjects: state.recentProjects,
      }),
    }
  )
);

// ============================================
// STORE DE CONSUMO (NEXOS/EXOS)
// ============================================

interface ConsumptionState {
  nexosSummary: NexosSummary | null;
  exosStatus: ExosConsumption[];
  isLoading: boolean;
  loadNexosSummary: () => Promise<void>;
  loadExosStatus: () => Promise<void>;
  recordNexosConsumption: (consumption: Omit<NexosSummary, 'id' | 'timestamp'>) => void;
  refreshExosForProvider: (providerName: string) => Promise<void>;
}

export const useConsumptionStore = create<ConsumptionState>()(
  persist(
    (set, get) => ({
      nexosSummary: null,
      exosStatus: [],
      isLoading: false,
      loadNexosSummary: async () => {
        set({ isLoading: true });
        try {
          const summary = await invoke<NexosSummary>('consumption_get_nexos');
          set({ nexosSummary: summary, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      },
      loadExosStatus: async () => {
        set({ isLoading: true });
        try {
          const status = await invoke<ExosConsumption[]>('consumption_get_exos');
          set({ exosStatus: status, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      },
      recordNexosConsumption: (consumption) => {
        invoke('consumption_record_nexos', { consumption }).catch(console.error);
      },
      refreshExosForProvider: async (providerName) => {
        const status = await invoke<ExosConsumption>('consumption_refresh_exos', { providerName });
        set(state => ({
          exosStatus: state.exosStatus.map(s => s.providerName === providerName ? status : s)
        }));
      },
    }),
    {
      name: 'tremox-consumption',
      storage: createJSONStorage(() => localStorage),
      partialize: () => ({}),
    }
  )
);

// ============================================
// STORE DE UI GLOBAL
// ============================================

interface UIState {
  activeSection: SidebarSection['id'];
  sidebarCollapsed: boolean;
  toasts: Toast[];
  modals: Map<string, { component: React.ReactNode; props: Record<string, unknown> }>;
  setActiveSection: (section: SidebarSection['id']) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  addToast: (toast: Omit<Toast, 'id'>) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  openModal: (id: string, component: React.ReactNode, props?: Record<string, unknown>) => void;
  closeModal: (id: string) => void;
  closeAllModals: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      activeSection: 'chat',
      sidebarCollapsed: false,
      toasts: [],
      modals: new Map(),
      setActiveSection: (section) => set({ activeSection: section }),
      toggleSidebar: () => set(state => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      addToast: (toast) => {
        const id = generateId('toast');
        const newToast: Toast = { ...toast, id, duration: toast.duration ?? 5000 };
        set(state => ({ toasts: [...state.toasts, newToast] }));
        if (newToast.duration && newToast.duration > 0) {
          setTimeout(() => get().removeToast(id), newToast.duration);
        }
        return id;
      },
      removeToast: (id) => set(state => ({ toasts: state.toasts.filter(t => t.id !== id) })),
      clearToasts: () => set({ toasts: [] }),
      openModal: (id, component, props = {}) => {
        set(state => {
          const newModals = new Map(state.modals);
          newModals.set(id, { component, props });
          return { modals: newModals };
        });
      },
      closeModal: (id) => {
        set(state => {
          const newModals = new Map(state.modals);
          newModals.delete(id);
          return { modals: newModals };
        });
      },
      closeAllModals: () => set({ modals: new Map() }),
    }),
    {
      name: 'tremox-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        activeSection: state.activeSection,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);

// ============================================
// HOOKS DE CONVENIENCIA
// ============================================

export function useSettings() { return useSettingsStore(); }
export function useChat() { return useChatStore(); }
export function useProviders() { return useProvidersStore(); }
export function useStudio() { return useStudioStore(); }
export function useConsumption() { return useConsumptionStore(); }
export function useUI() { return useUIStore(); }

// ============================================
// INICIALIZACAO
// ============================================

export async function initializeStores() {
  await Promise.all([
    useSettingsStore.getState().loadSettings(),
    useChatStore.getState().loadConversations(),
    useProvidersStore.getState().loadModels(''),
    useStudioStore.getState().loadRecentProjects(),
    useConsumptionStore.getState().loadNexosSummary(),
    useConsumptionStore.getState().loadExosStatus(),
  ]);
}