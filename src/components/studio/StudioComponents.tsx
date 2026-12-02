// ============================================
// COMPONENTES DO TREMOX STUDIO
// ============================================

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../utils';
import { useStudioStore, useChatStore, useSettingsStore, useUIStore } from '../../stores';
import { REASONING_LEVELS, MODEL_IDENTITIES } from '../../types';
import {
  Folder,
  File,
  FileCode,
  Search,
  ChevronRight,
  ChevronDown,
  X,
  Plus,
  MoreVertical,
  Terminal,
  MessageSquare,
  Layout,
  Save,
  RotateCcw,
  Play,
  Square,
  GitBranch,
  Zap,
  Cpu,
  Brain,
  Sparkles,
  Loader2,
  Bot,
  Send,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Textarea, Select } from '../ui/Input';
import { Card, ScrollArea, Badge, Avatar } from '../ui/Card';
import { Tabs, TabPanel } from '../ui/Tabs';
import { Modal, Dropdown, type DropdownItem } from '../ui/Modal';
import { Sidebar, Header } from '../layout/Sidebar';
import { formatTimestamp, generateId } from '../../utils';
import Editor, { type Editor as MonacoEditor } from '@monaco-editor/react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { SearchAddon } from '@xterm/addon-search';
import '@xterm/xterm/css/xterm.css';

// ============================================
// FILE TREE
// ============================================

interface FileTreeNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
  isOpen?: boolean;
  isSelected?: boolean;
  language?: string;
}

interface FileTreeProps {
  nodes: FileTreeNode[];
  onFileClick: (node: FileTreeNode) => void;
  onFolderToggle: (node: FileTreeNode) => void;
  selectedPath?: string;
}

export function FileTree({ nodes, onFileClick, onFolderToggle, selectedPath }: FileTreeProps) {
  const renderNode = (node: FileTreeNode, depth = 0): React.ReactElement => {
    const isSelected = node.path === selectedPath;
    const hasChildren = node.type === 'directory' && node.children && node.children.length > 0;
    const isOpen = node.isOpen || false;
    
    const getIcon = () => {
      if (node.type === 'directory') {
        return isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />;
      }
      return node.language ? <FileCode className="w-4 h-4" /> : <File className="w-4 h-4" />;
    };
    
    const getIconColor = () => {
      if (node.type === 'directory') return 'text-tremox-warning';
      if (node.language) return 'text-tremox-primary';
      return 'text-tremox-text-muted';
    };
    
    return (
      <div key={node.id}>
        <button
          onClick={() => {
            if (node.type === 'directory' && hasChildren) {
              onFolderToggle(node);
            } else if (node.type === 'file') {
              onFileClick(node);
            }
          }}
          className={cn(
            'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors',
            'hover:bg-tremox-bg-tertiary',
            isSelected && 'bg-tremox-primary/10 text-tremox-primary',
            !isSelected && 'text-tremox-text-secondary hover:text-tremox-text'
          )}
          style={{ paddingLeft: `${12 + depth * 16}px` }}
        >
          <span className={cn('flex-shrink-0', getIconColor())}>{getIcon()}</span>
          <span className="flex-1 truncate">{node.name}</span>
        </button>
        
        {hasChildren && isOpen && (
          <div className="overflow-hidden">
            {node.children!.map(child => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };
  
  return (
    <ScrollArea className="h-full">
      <div className="p-2">{nodes.map(node => renderNode(node))}</div>
    </ScrollArea>
  );
}

// ============================================
// MONACO EDITOR WRAPPER
// ============================================

interface EditorTabProps {
  node: FileTreeNode;
  content: string;
  language: string;
  isDirty: boolean;
  onContentChange: (content: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export function EditorTab({ node, content, language, isDirty, onContentChange, onSave, onClose }: EditorTabProps) {
  const editorRef = useRef<MonacoEditor | null>(null);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  if (!mounted) {
    return <div className="flex-1 flex items-center justify-center">Carregando editor...</div>;
  }
  
  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      onContentChange(value);
    }
  };
  
  const handleEditorMount = (editor: any, monaco: any) => {
    // Configurar formatação ao salvar
    editor.onDidChangeModelContent(() => {
      // Auto-save logic could go here
    });
  };
  
  return (
    <div className="flex-1 flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-tremox-border bg-tremox-bg-tertiary/50">
        <div className="flex items-center gap-2">
          <FileCode className={cn('w-4 h-4', node.language ? 'text-tremox-primary' : 'text-tremox-text-muted')} />
          <span className="truncate font-medium text-sm">{node.name}</span>
          {isDirty && <span className="w-1.5 h-1.5 rounded-full bg-tremox-warning" />}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={onSave} disabled={!isDirty} aria-label="Salvar">
            <Save className="w-3 h-3" />
          </Button>
          <Button variant="ghost" size="xs" onClick={onClose} aria-label="Fechar arquivo">
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>
      <Editor
        ref={editorRef}
        height="100%"
        language={language}
        value={content}
        onChange={handleEditorChange}
        onMount={handleEditorMount}
        theme="vs-dark"
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true },
        }}
      />
    </div>
  );
}

// ============================================
// TERMINAL
// ============================================

interface TerminalProps {
  projectPath: string;
  onCommand?: (command: string) => void;
}

export function StudioTerminal({ projectPath, onCommand }: TerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [initialized, setInitialized] = useState(false);
  
  useEffect(() => {
    if (initialized || !terminalRef.current) return;
    
    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
      theme: {
        background: '#0A0A0F',
        foreground: '#F5F5F5',
        cursor: '#7C3AED',
        black: '#1A1A24',
        red: '#EF4444',
        green: '#22C55E',
        yellow: '#F59E0B',
        blue: '#7C3AED',
        magenta: '#A855F7',
        cyan: '#06B6D4',
        white: '#E0E0EB',
        brightBlack: '#6A6A7A',
        brightRed: '#F87171',
        brightGreen: '#4ADE80',
        brightYellow: '#FBBF24',
        brightBlue: '#8B5CF6',
        brightMagenta: '#C084FC',
        brightCyan: '#22D3EE',
        brightWhite: '#F5F5F5',
      },
    });
    
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(new WebLinksAddon());
    term.loadAddon(new SearchAddon());
    
    term.open(terminalRef.current!);
    fitAddon.fit();
    
    term.write('\r\n\x1b[38;5;99mTremox Studio Terminal\x1b[0m\r\n');
    term.write(`\x1b[90m${projectPath}\x1b[0m\r\n$ `);
    
    term.onData(data => {
      // Handle input
      if (data === '\r') {
        term.write('\r\n');
        // Extract command and send to backend
        // onCommand?.(currentCommand);
        term.write('$ ');
      } else if (data === '\u0003') { // Ctrl+C
        term.write('^C\r\n$ ');
      } else if (data === '\u007f') { // Backspace
        term.write('\b \b');
      } else {
        term.write(data);
      }
    });
    
    xtermRef.current = term;
    fitAddonRef.current = fitAddon;
    setInitialized(true);
    
    const handleResize = () => fitAddon.fit();
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      term.dispose();
      xtermRef.current = null;
    };
  }, [initialized, projectPath, onCommand]);
  
  return (
    <div ref={terminalRef} className="h-full w-full" />
  );
}

// ============================================
// AGENT CHAT
// ============================================

interface AgentChatProps {
  projectPath: string;
}

export function AgentChat({ projectPath }: AgentChatProps) {
  const {
    inputValue,
    setInputValue,
    sendMessage,
    isGenerating,
    selectedIdentity,
    selectedReasoning,
    setSelectedIdentity,
    setSelectedReasoning,
  } = useChatStore();
  
  const { addToast } = useUIStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const handleSubmit = () => {
    if (inputValue.trim()) {
      sendMessage(inputValue, []);
    }
  };
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };
  
  return (
    <div className="flex flex-col h-full border-t border-tremox-border bg-tremox-bg">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-tremox-border bg-tremox-bg-secondary">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-tremox-primary" />
          <span className="font-medium">Agente</span>
        </div>
        <div className="flex items-center gap-1">
          <Select
            value={selectedIdentity}
            onChange={e => setSelectedIdentity(e.target.value as any)}
            options={Object.entries(MODEL_IDENTITIES).map(([k, v]) => ({ value: k as any, label: v.displayName }))}
            className="w-24"
          />
          <Select
            value={selectedReasoning}
            onChange={e => setSelectedReasoning(e.target.value as any)}
            options={Object.entries(REASONING_LEVELS).map(([k, v]) => ({ value: k as any, label: v.label }))}
            className="w-28"
          />
        </div>
      </div>
      
      {/* Messages */}
      <ScrollArea className="flex-1 p-3 space-y-4">
        <div className="text-center text-tremox-text-muted py-8">
          <Bot className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Olá! Sou o agente do Tremox Studio.</p>
          <p className="text-sm mt-1">Como posso ajudar com seu projeto?</p>
        </div>
        <div ref={messagesEndRef} />
      </ScrollArea>
      
      {/* Input */}
      <div className="p-3 border-t border-tremox-border bg-tremox-bg-secondary">
        <Textarea
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isGenerating ? 'Processando...' : 'Descreva a tarefa para o agente...'}
          minRows={2}
          maxRows={6}
          className="mb-2"
          disabled={isGenerating}
        />
        <div className="flex justify-end">
          {isGenerating ? (
            <Button variant="danger" size="sm" onClick={() => {}} disabled>
              <Loader2 className="w-4 h-4 animate-spin mr-2" /> Processando...
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={handleSubmit} disabled={!inputValue.trim()}>
              <Send className="w-4 h-4 mr-2" /> Enviar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// STUDIO LAYOUT
// ============================================

export function StudioLayout() {
  const {
    currentProject,
    fileTree,
    openFiles,
    activeFileId,
    terminalSessions,
    activeTerminalId,
    showFileTree,
    showTerminal,
    showAgentChat,
    sidebarWidth,
    terminalHeight,
    setSidebarWidth,
    setTerminalHeight,
    openFile,
    closeFile,
    setActiveFile,
    updateFileContent,
    saveFile,
    createTerminal,
    closeTerminal,
    setActiveTerminal,
    toggleFileTree,
    toggleTerminal,
    toggleAgentChat,
  } = useStudioStore();
  
  const [fileTreeWidth, setFileTreeWidth] = useState(280);
  const [terminalHeightState, setTerminalHeightState] = useState(200);
  
  const activeFile = activeFileId ? openFiles.get(activeFileId) : null;
  const activeTerminal = activeTerminalId ? terminalSessions.get(activeTerminalId) : null;
  
  if (!currentProject) {
    return <StudioWelcome onOpenProject={path => {}} />;
  }
  
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between h-10 px-3 border-b border-tremox-border bg-tremox-bg-secondary">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-tremox-bg-tertiary">
            <Folder className="w-4 h-4 text-tremox-warning" />
            <span className="font-medium text-sm truncate max-w-[200px]">{currentProject.name}</span>
          </div>
          <div className="flex items-center gap-1 border-l border-tremox-border pl-3">
            <Button variant="ghost" size="xs" onClick={toggleFileTree} aria-label={showFileTree ? 'Ocultar arquivos' : 'Mostrar arquivos'}>
              <Layout className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="xs" onClick={toggleTerminal} aria-label={showTerminal ? 'Ocultar terminal' : 'Mostrar terminal'}>
              <Terminal className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="xs" onClick={toggleAgentChat} aria-label={showAgentChat ? 'Ocultar agente' : 'Mostrar agente'}>
              <MessageSquare className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => {}} aria-label="Git">
            <GitBranch className="w-4 h-4" />
          </Button>
          <Button variant="primary" size="sm" onClick={() => activeFileId && saveFile(activeFileId)}>
            <Save className="w-4 h-4 mr-1" /> Salvar
          </Button>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* File Tree Sidebar */}
        <AnimatePresence>
          {showFileTree && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: fileTreeWidth, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="flex flex-col border-r border-tremox-border bg-tremox-bg overflow-hidden"
              style={{ width: fileTreeWidth, minWidth: 200, maxWidth: 500 }}
            >
              <div className="p-2 border-b border-tremox-border flex items-center justify-between">
                <span className="text-xs font-medium text-tremox-text-muted">ARQUIVOS</span>
                <Button variant="ghost" size="xs" onClick={() => {}} aria-label="Novo arquivo">
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
              <FileTree
                nodes={fileTree}
                onFileClick={node => openFile(node.path)}
                onFolderToggle={node => {}}
                selectedPath={activeFileId}
              />
              <div className="h-1 bg-tremox-border" style={{ cursor: 'col-resize' }} onMouseDown={e => {
                const startX = e.clientX;
                const startWidth = fileTreeWidth;
                const onMove = (e: MouseEvent) => setFileTreeWidth(Math.max(200, Math.min(500, startWidth + e.clientX - startX)));
                const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
              }} />
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Editor Area */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Tabs */}
          <div className="flex items-center h-9 border-b border-tremox-border bg-tremox-bg-secondary overflow-x-auto px-2">
            {Array.from(openFiles.entries()).map(([fileId, file]) => (
              <button
                key={fileId}
                onClick={() => setActiveFile(fileId)}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-sm font-medium transition-colors',
                  'hover:bg-tremox-bg-tertiary',
                  activeFileId === fileId
                    ? 'bg-tremox-bg text-tremox-text border-b-2 border-tremox-primary'
                    : 'text-tremox-text-secondary'
                )}
              >
                <FileCode className={cn('w-3.5 h-3.5', file.language ? 'text-tremox-primary' : 'text-tremox-text-muted')} />
                <span className="truncate max-w-[150px]">{fileId.split(/[/\\]/).pop()}</span>
                {file.isDirty && <span className="w-1.5 h-1.5 rounded-full bg-tremox-warning" />}
                <Button variant="ghost" size="xs" onClick={e => { e.stopPropagation(); closeFile(fileId); }} aria-label="Fechar">
                  <X className="w-3 h-3" />
                </Button>
              </button>
            ))}
            {openFiles.size === 0 && (
              <div className="flex-1 flex items-center justify-center text-tremox-text-muted text-sm">
                Nenhum arquivo aberto. Clique em um arquivo na árvore para abri-lo.
              </div>
            )}
          </div>
          
          {/* Editor Content */}
          <div className="flex-1 overflow-hidden relative">
            {activeFile && activeFileId ? (
              <EditorTab
                node={{ id: activeFileId, name: activeFileId, path: activeFileId, type: 'file', language: activeFile.language }}
                content={activeFile.content}
                language={activeFile.language}
                isDirty={activeFile.isDirty}
                onContentChange={content => updateFileContent(activeFileId, content)}
                onSave={() => saveFile(activeFileId!)}
                onClose={() => closeFile(activeFileId!)}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center bg-tremox-bg">
                <div className="text-center text-tremox-text-muted">
                  <FileCode className="w-16 h-16 mx-auto mb-4 opacity-30" />
                  <p>Nenhum arquivo aberto</p>
                  <p className="text-sm mt-1">Selecione um arquivo na árvore lateral</p>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Terminal / Agent Panel */}
        <AnimatePresence>
          {(showTerminal || showAgentChat) && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: terminalHeightState, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-tremox-border bg-tremox-bg overflow-hidden flex flex-col"
              style={{ height: terminalHeightState, minHeight: 100, maxHeight: 500 }}
            >
              <div className="h-1 bg-tremox-border" style={{ cursor: 'row-resize' }} onMouseDown={e => {
                const startY = e.clientY;
                const startHeight = terminalHeightState;
                const onMove = (e: MouseEvent) => setTerminalHeightState(Math.max(100, Math.min(500, startHeight - (e.clientY - startY))));
                const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
              }} />
              
              <Tabs
                tabs={[
                  { id: 'terminal', label: 'Terminal', icon: <Terminal className="w-4 h-4" /> },
                  { id: 'agent', label: 'Agente', icon: <Bot className="w-4 h-4" /> },
                ]}
                activeTab={showAgentChat ? 'agent' : 'terminal'}
                onChange={id => { if (id === 'agent') toggleAgentChat(); else toggleTerminal(); }}
                variant="pills"
              />
              
              <TabPanel id="terminal" activeTab={showAgentChat ? 'agent' : 'terminal'}>
                <StudioTerminal projectPath={currentProject.path} />
              </TabPanel>
              
              <TabPanel id="agent" activeTab={showAgentChat ? 'agent' : 'terminal'}>
                <AgentChat projectPath={currentProject.path} />
              </TabPanel>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ============================================
// STUDIO WELCOME SCREEN
// ============================================

interface StudioWelcomeProps {
  onOpenProject: (path: string) => void;
}

export function StudioWelcome({ onOpenProject }: StudioWelcomeProps) {
  const { recentProjects, openProject } = useStudioStore();
  
  const handleOpenFolder = async () => {
    // TODO: Usar Tauri dialog
    // const path = await selectFolder();
    // if (path) await openProject(path);
  };
  
  const handleCreateProject = async () => {
    // TODO: Implementar criação de projeto
  };
  
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl text-center"
      >
        {/* Mascot */}
        <img
          src="/assets/mascot.gif"
          alt="Tremox Mascot"
          className="w-32 h-32 mx-auto mb-8"
          style={{ imageRendering: 'pixelated' }}
        />
        
        <h1 className="text-4xl font-bold text-tremox-text mb-4">Tremox Studio</h1>
        <p className="text-tremox-text-secondary text-lg mb-10 max-w-xl mx-auto">
          Ambiente de desenvolvimento autônomo com IA. Abra um projeto existente ou crie um novo para começar.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
          <Button variant="primary" size="lg" onClick={handleOpenFolder} className="w-full sm:w-auto">
            <Folder className="w-5 h-5 mr-2" /> Abrir Projeto
          </Button>
          <Button variant="secondary" size="lg" onClick={handleCreateProject} className="w-full sm:w-auto">
            <Plus className="w-5 h-5 mr-2" /> Criar Projeto
          </Button>
        </div>
        
        {recentProjects.length > 0 && (
          <div className="text-left">
            <h3 className="text-sm font-medium text-tremox-text-muted mb-4">Projetos Recentes</h3>
            <div className="space-y-2">
              {recentProjects.slice(0, 5).map(project => (
                <Button
                  key={project.id}
                  variant="ghost"
                  fullWidth
                  className="justify-start gap-3"
                  onClick={() => openProject(project.path)}
                >
                  <Folder className="w-5 h-5 text-tremox-warning flex-shrink-0" />
                  <div className="flex-1 text-left min-w-0">
                    <p className="font-medium truncate">{project.name}</p>
                    <p className="text-xs text-tremox-text-muted truncate">{project.path}</p>
                  </div>
                  <span className="text-xs text-tremox-text-muted">
                    {formatTimestamp(project.lastOpenedAt)}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ============================================
// STUDIO PAGE
// ============================================

export function StudioPage() {
  const { activeSection, setActiveSection } = useUIStore();
  
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar onSectionChange={setActiveSection} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header title="Studio" />
        <StudioLayout />
      </div>
    </div>
  );
}