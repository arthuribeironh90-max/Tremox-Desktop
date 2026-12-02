// ============================================
// COMPONENTES DO CHAT
// ============================================

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../utils';
import { useChatStore, useSettingsStore, useUIStore } from '../../stores';
import { REASONING_LEVELS, MODEL_IDENTITIES } from '../../types';
import {
  Send,
  X,
  Copy,
  Check,
  ChevronDown,
  MoreVertical,
  Bot,
  User,
  Zap,
  Cpu,
  Brain,
  Sparkles,
  Terminal,
  Loader2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { Select, SelectOption } from '../ui/Input';
import { Card, ScrollArea, Badge, Avatar } from '../ui/Card';
import { Tooltip } from '../ui/Tooltip';
import { Dropdown, DropdownItem } from '../ui/Modal';
import { Sidebar, Header } from '../layout/Sidebar';
import { formatTimestamp, copyToClipboard } from '../../utils';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import rehypeHighlight from 'rehype-highlight';

// ============================================
// MESSAGE BUBBLE
// ============================================

interface MessageBubbleProps {
  message: {
    id: string;
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    reasoning?: string;
    modelUsed?: string;
    providerUsed?: string;
    tokensInput?: number;
    tokensOutput?: number;
    isStreaming?: boolean;
    createdAt: number;
  };
  onCopy?: (content: string) => void;
  onRetry?: () => void;
  showMetadata?: boolean;
}

export function MessageBubble({ message, onCopy, onRetry, showMetadata = true }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';
  const isStreaming = message.isStreaming;
  
  const handleCopy = async () => {
    await copyToClipboard(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onCopy?.(message.content);
  };
  
  const formatContent = (content: string) => {
    // Para streaming, não processar markdown até finalizar
    if (isStreaming) return content;
    return content;
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'flex gap-3 max-w-[85%]',
        isUser && 'justify-end flex-row-reverse',
        isAssistant && 'justify-start'
      )}
    >
      {!isUser && (
        <Avatar
          name="Tremox"
          size="sm"
          className="flex-shrink-0 mt-1"
          style={{ background: 'linear-gradient(135deg, #7C3AED, #A855F7)' }}
        />
      )}
      
      <div className={cn(
        'flex flex-col gap-1.5',
        isUser ? 'items-end' : 'items-start'
      )}>
        <div
          className={cn(
            'relative rounded-2xl px-4 py-2.5 max-w-full',
            isUser
              ? 'bg-tremox-primary text-white rounded-br-md'
              : 'bg-tremox-bg-tertiary text-tremox-text rounded-bl-md border border-tremox-border'
          )}
        >
          {/* Reasoning */}
          <AnimatePresence>
            {message.reasoning && (
              <motion.div
                key="reasoning"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-2"
              >
                <details className={showReasoning ? 'open' : ''} onToggle={() => setShowReasoning(!showReasoning)}>
                  <summary className="flex items-center gap-2 text-xs text-tremox-text-muted cursor-pointer select-none">
                    <Brain className="w-3 h-3" />
                    <span>Raciocínio ({message.reasoning.length} chars)</span>
                    <ChevronDown className="w-3 h-3 transition-transform duration-200" style={{ transform: showReasoning ? 'rotate(180deg)' : '' }} />
                  </summary>
                  <div className="mt-2 p-3 bg-tremox-bg/50 rounded-lg text-xs font-mono text-tremox-text-secondary whitespace-pre-wrap max-h-64 overflow-auto">
                    {message.reasoning}
                  </div>
                </details>
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Content */}
          <div className={cn('whitespace-pre-wrap break-words', isUser ? 'text-white' : 'text-tremox-text')}>
            {isUser ? (
              <p>{message.content}</p>
            ) : (
              <ReactMarkdown
                rehypePlugins={[rehypeHighlight]}
                components={{
                  code: ({ node, children, ...props }) => {
                    const language = (node as any).data?.language || 'plaintext';
                    return (
                      <CodeBlock
                        language={language}
                        code={String(children)}
                        onCopy={handleCopy}
                      />
                    );
                  },
                  pre: ({ children }) => <div className="my-2">{children}</div>,
                }}
              >
                {formatContent(message.content)}
              </ReactMarkdown>
            )}
          </div>
          
          {/* Streaming indicator */}
          {isStreaming && (
            <div className="flex items-center gap-2 mt-2 text-xs text-tremox-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Gerando resposta...</span>
            </div>
          )}
        </div>
        
        {/* Metadata & Actions */}
        {(showMetadata || isAssistant) && (
          <div className={cn('flex items-center gap-2 text-xs text-tremox-text-muted px-1', isUser ? 'justify-end' : 'justify-start')}>
            <span>{formatTimestamp(message.createdAt)}</span>
            
            {isAssistant && message.modelUsed && (
              <Badge variant="outline" size="sm">
                {message.modelUsed}
              </Badge>
            )}
            
            {isAssistant && message.providerUsed && (
              <Badge variant="outline" size="sm">
                {message.providerUsed}
              </Badge>
            )}
            
            {isAssistant && message.tokensInput && message.tokensOutput && (
              <Badge variant="outline" size="sm">
                {message.tokensInput + message.tokensOutput} tokens
              </Badge>
            )}
            
            {!isUser && (
              <div className="flex items-center gap-1 ml-auto">
                <Button variant="ghost" size="xs" onClick={handleCopy} aria-label={copied ? 'Copiado!' : 'Copiar'}>
                  {copied ? <Check className="w-3 h-3 text-tremox-success" /> : <Copy className="w-3 h-3" />}
                </Button>
                {onRetry && message.isStreaming === false && (
                  <Button variant="ghost" size="xs" onClick={onRetry} aria-label="Regenerar">
                    <Loader2 className="w-3 h-3" />
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      {isUser && (
        <Avatar name="Você" size="sm" className="flex-shrink-0 mt-1" />
      )}
    </motion.div>
  );
}

// ============================================
// CODE BLOCK
// ============================================

interface CodeBlockProps {
  language: string;
  code: string;
  onCopy?: () => void;
}

function CodeBlock({ language, code, onCopy }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    await copyToClipboard(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onCopy?.();
  };
  
  const getLanguageLabel = (lang: string) => {
    const labels: Record<string, string> = {
      ts: 'TypeScript',
      tsx: 'TSX',
      js: 'JavaScript',
      jsx: 'JSX',
      py: 'Python',
      rs: 'Rust',
      go: 'Go',
      java: 'Java',
      cpp: 'C++',
      c: 'C',
      cs: 'C#',
      php: 'PHP',
      rb: 'Ruby',
      sh: 'Bash',
      sql: 'SQL',
      json: 'JSON',
      yaml: 'YAML',
      toml: 'TOML',
      html: 'HTML',
      css: 'CSS',
      scss: 'SCSS',
      md: 'Markdown',
      dockerfile: 'Dockerfile',
    };
    return labels[lang] || lang.toUpperCase();
  };
  
  return (
    <div className="relative group rounded-lg bg-tremox-bg border border-tremox-border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-tremox-border bg-tremox-bg-tertiary">
        <span className="text-xs font-mono text-tremox-text-muted">{getLanguageLabel(language)}</span>
        <Button
          variant="ghost"
          size="xs"
          onClick={handleCopy}
          aria-label={copied ? 'Copiado!' : 'Copiar código'}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {copied ? <Check className="w-3 h-3 text-tremox-success" /> : <Copy className="w-3 h-3" />}
        </Button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={oneDark}
        codeTagProps={{ className: 'font-mono text-sm' }}
        lineNumberStyle={{ color: '#6a6a7a' }}
        showLineNumbers={code.split('\n').length > 10}
        wrapLines={true}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

// ============================================
// CHAT INPUT
// ============================================

export function ChatInput() {
  const {
    inputValue,
    setInputValue,
    attachments,
    clearAttachments,
    removeAttachment,
    sendMessage,
    isGenerating,
    cancelGeneration,
    selectedIdentity,
    selectedReasoning,
    setSelectedIdentity,
    setSelectedReasoning,
  } = useChatStore();
  
  const { settings } = useSettingsStore();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputValue.trim() || attachments.length > 0) {
        sendMessage(inputValue, attachments);
      }
    }
  };
  
  const handleSubmit = () => {
    if (inputValue.trim() || attachments.length > 0) {
      sendMessage(inputValue, attachments);
    }
  };
  
  // Identity selector items
  const identityItems: SelectOption[] = Object.entries(MODEL_IDENTITIES).map(([key, value]) => ({
    value: key as 'vex' | 'modus' | 'nyx',
    label: value.displayName,
  }));
  
  // Reasoning selector items
  const reasoningItems: SelectOption[] = Object.entries(REASONING_LEVELS).map(([key, value]) => ({
    value: key as any,
    label: value.label,
  }));
  
  return (
    <div className="border-t border-tremox-border bg-tremox-bg/50 backdrop-blur-lg p-4">
      {/* Attachments */}
      {attachments.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {attachments.map(att => (
            <span key={att.id} className="flex items-center gap-1.5 px-2 py-1 bg-tremox-bg-tertiary rounded-lg text-xs">
              <span className="text-tremox-text-secondary">{att.name}</span>
              <Button variant="ghost" size="xs" onClick={() => removeAttachment(att.id)} aria-label="Remover anexo">
                <X className="w-3 h-3" />
              </Button>
            </span>
          ))}
          <Button variant="ghost" size="xs" onClick={clearAttachments} className="text-tremox-text-muted">
            Limpar tudo
          </Button>
        </div>
      )}
      
      <div className="flex items-end gap-3">
        {/* Selectors */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Tooltip content="Identidade do modelo" position="top">
            <Select
              value={selectedIdentity}
              onChange={e => setSelectedIdentity(e.target.value as any)}
              options={identityItems}
              className="w-32"
            />
          </Tooltip>
          
          <Tooltip content="Nível de raciocínio" position="top">
            <Select
              value={selectedReasoning}
              onChange={e => setSelectedReasoning(e.target.value as any)}
              options={reasoningItems}
              className="w-36"
            />
          </Tooltip>
        </div>
        
        {/* Textarea */}
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isGenerating ? 'Gerando resposta...' : 'Digite sua mensagem (Enter para enviar, Shift+Enter para nova linha)'}
            minRows={1}
            maxRows={8}
            className="pr-16"
            disabled={isGenerating}
          />
        </div>
        
        {/* Send/Cancel Button */}
        <div className="flex-shrink-0">
          {isGenerating ? (
            <Button
              variant="danger"
              size="md"
              onClick={cancelGeneration}
              aria-label="Cancelar geração"
              className="h-10"
            >
              <X className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={handleSubmit}
              disabled={!inputValue.trim() && attachments.length === 0}
              aria-label="Enviar mensagem"
              className="h-10"
            >
              <Send className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
      
      <p className="mt-2 text-xs text-tremox-text-muted text-center">
        {settings.modelIdentities[selectedIdentity]?.description || MODEL_IDENTITIES[selectedIdentity].description}
      </p>
    </div>
  );
}

// ============================================
// CONVERSATION LIST (Sidebar)
// ============================================

interface ConversationListProps {
  onNewConversation: () => void;
}

export function ConversationList({ onNewConversation }: ConversationListProps) {
  const {
    conversations,
    currentConversationId,
    setCurrentConversation,
    deleteConversation,
    createConversation,
  } = useChatStore();
  
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  
  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="p-3 border-b border-tremox-border">
        <Button
          variant="primary"
          size="sm"
          fullWidth
          leftIcon={<Icon className="w-4 h-4" />}>
          <Plus className="w-4 h-4" /> Nova conversa
        </Button>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="py-8 text-center text-tremox-text-muted text-sm">
              Nenhuma conversa ainda
            </div>
          ) : (
            conversations.map(conv => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={currentConversationId === conv.id}
                onClick={() => setCurrentConversation(conv.id)}
                onDelete={() => deleteConversation(conv.id)}
                hovered={hoveredId === conv.id}
                onHover={() => setHoveredId(conv.id)}
                onLeave={() => setHoveredId(null)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

interface ConversationItemProps {
  conversation: {
    id: string;
    title: string;
    updatedAt: number;
    messageCount: number;
    modelIdentity: string;
  };
  isActive: boolean;
  onClick: () => void;
  onDelete: () => void;
  hovered: boolean;
  onHover: () => void;
  onLeave: () => void;
}

function ConversationItem({ conversation, isActive, onClick, onDelete, hovered, onHover, onLeave }: ConversationItemProps) {
  const identity = MODEL_IDENTITIES[conversation.modelIdentity as any];
  
  return (
    <div
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      className="relative group"
    >
      <button
        onClick={onClick}
        className={cn(
          'w-full px-3 py-2.5 rounded-lg text-left transition-colors',
          'hover:bg-tremox-bg-tertiary',
          isActive && 'bg-tremox-primary/10 border border-tremox-primary/30',
          'focus:outline-none focus:ring-2 focus:ring-tremox-primary'
        )}
      >
        <div className="flex items-start gap-2">
          <div className={cn(
            'w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
            conversation.modelIdentity === 'vex' && 'bg-tremox-success',
            conversation.modelIdentity === 'modus' && 'bg-tremox-primary',
            conversation.modelIdentity === 'nyx' && 'bg-tremox-accent',
          )} />
          <div className="flex-1 min-w-0">
            <p className={cn(
              'font-medium text-sm truncate',
              isActive ? 'text-tremox-text' : 'text-tremox-text-secondary'
            )}>
              {conversation.title}
            </p>
            <p className="text-xs text-tremox-text-muted truncate mt-0.5">
              {formatTimestamp(conversation.updatedAt)} • {conversation.messageCount} msgs
            </p>
          </div>
        </div>
      </button>
      
      {hovered && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button variant="ghost" size="xs" onClick={onDelete} aria-label="Excluir conversa">
            <Trash2 className="w-3 h-3 text-tremox-error" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ============================================
// CHAT AREA (Main)
// ============================================

export function ChatArea() {
  const {
    currentConversationId,
    messages,
    isGenerating,
    selectedIdentity,
    selectedReasoning,
  } = useChatStore();
  const { addToast } = useUIStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  const currentMessages = currentConversationId ? messages[currentConversationId] || [] : [];
  
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);
  
  useEffect(() => {
    scrollToBottom();
  }, [currentMessages, scrollToBottom]);
  
  if (!currentConversationId) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-tremox-primary to-tremox-accent flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-semibold text-tremox-text mb-2">Bem-vindo ao Tremox Chat</h2>
          <p className="text-tremox-text-secondary max-w-md mx-auto">
            Selecione uma conversa ao lado ou crie uma nova para começar.
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Messages */}
      <ScrollArea ref={scrollAreaRef} className="flex-1 p-4 space-y-4">
        {currentMessages.map((message, index) => (
          <MessageBubble
            key={message.id}
            message={message}
            onRetry={() => {
              // TODO: Implementar retry
              addToast({ type: 'info', title: 'Regenerar', message: 'Funcionalidade em desenvolvimento' });
            }}
          />
        ))}
        <div ref={messagesEndRef} />
      </ScrollArea>
      
      {/* Input */}
      <ChatInput />
    </div>
  );
}

// ============================================
// CHAT PAGE (Complete)
// ============================================

export function ChatPage() {
  const { activeSection, setActiveSection, sidebarCollapsed } = useUIStore();
  const { conversations, currentConversationId, setCurrentConversation, createConversation } = useChatStore();
  
  const handleNewConversation = () => {
    createConversation().then(conv => setCurrentConversation(conv.id));
  };
  
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar onSectionChange={setActiveSection} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header title="Chat" />
        <div className="flex-1 flex overflow-hidden">
          <ConversationList onNewConversation={handleNewConversation} />
          <div className="w-px bg-tremox-border" />
          <ChatArea />
        </div>
      </div>
    </div>
  );
}

// Import icons
import { Plus, Trash2, Icon } from 'lucide-react';