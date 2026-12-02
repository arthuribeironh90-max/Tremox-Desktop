// ============================================
// COMPONENTES DE CONFIGURAÇÕES
// ============================================

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils';
import { useSettingsStore, useProvidersStore, useUIStore, useConsumptionStore } from '../../stores';
import { PROVIDERS, ProviderName, REASONING_LEVELS, MODEL_IDENTITIES, ReasoningLevel, ModelIdentity } from '../../types';
import {
  Save,
  Palette,
  Layout,
  Zap,
  Brain,
  Terminal,
  Bell,
  Shield,
  User,
  Info,
  Server,
  Key,
  Trash2,
  CheckCircle,
  AlertCircle,
  Loader2,
  Plus,
  Edit2,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  Globe,
  Database,
  DollarSign,
  CreditCard,
  RefreshCw,
  Sparkles,
  RotateCcw,
  MoreVertical,
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { Button } from '../ui/Button';
import { Input, Textarea, Select, Switch, Checkbox } from '../ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Tabs, TabPanel, Badge, ScrollArea } from '../ui/Card';
import { Modal, ConfirmModal, Drawer, Toast, ToastContainer, Dropdown, type DropdownItem } from '../ui/Modal';
import { Sidebar, Header } from '../layout/Sidebar';
import { formatCost, formatTokens } from '../../utils';
import { NeonProviderForm } from './ProviderForm';

// ============================================
// SETTINGS PAGE
// ============================================

const SETTINGS_TABS = [
  { id: 'general', label: 'Geral', icon: Layout },
  { id: 'appearance', label: 'Aparência', icon: Palette },
  { id: 'consumption', label: 'Uso e Consumo', icon: DollarSign },
  { id: 'models', label: 'Modelos', icon: Brain },
  { id: 'reasoning', label: 'Pensamento', icon: Zap },
  { id: 'studio', label: 'Studio', icon: Terminal },
  { id: 'notifications', label: 'Notificações', icon: Bell },
  { id: 'privacy', label: 'Privacidade e Segurança', icon: Shield },
  { id: 'account', label: 'Conta', icon: User },
  { id: 'about', label: 'Sobre', icon: Info },
] as const;

type SettingsTabId = typeof SETTINGS_TABS[number]['id'];

export function SettingsPage() {
  const { activeSection, setActiveSection } = useUIStore();
  const { settings, updateSetting, updateModelIdentity, saveSettings, isLoading } = useSettingsStore();
  const { providers, addProvider, removeProvider, validateProvider, loadModels, isValidating, validationErrors } = useProvidersStore();
  const { nexosSummary, exosStatus, loadNexosSummary, loadExosStatus, refreshExosForProvider } = useConsumptionStore();
  const nexosRates = settings.nexosRates || [];
  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [showProviderModal, setShowProviderModal] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar onSectionChange={setActiveSection} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header title="Configurações" />
        <div className="flex-1 flex overflow-hidden">
          {/* Settings Sidebar */}
          <div className="w-56 border-r border-tremox-border bg-tremox-bg-secondary flex flex-col overflow-hidden">
            <ScrollArea className="flex-1 p-3">
              <nav className="space-y-1" role="navigation" aria-label="Configurações">
                {SETTINGS_TABS.map(tab => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <Button
                      key={tab.id}
                      variant={isActive ? 'primary' : 'ghost'}
                      size="sm"
                      fullWidth
                      leftIcon={<Icon className="w-4 h-4" />}
                      onClick={() => setActiveTab(tab.id)}
                      className="justify-start gap-3"
                    >
                      {tab.label}
                    </Button>
                  );
                })}
              </nav>
            </ScrollArea>
          </div>
          
          {/* Settings Content */}
          <div className="flex-1 overflow-auto">
            <ScrollArea className="h-full p-6">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                key={activeTab}
              >
                {renderSettingsTab(activeTab, {
                  settings,
                  updateSetting,
                  updateModelIdentity,
                  saveSettings,
                  isLoading,
                  providers,
                  addProvider,
                  removeProvider,
                  validateProvider,
                  loadModels,
                  isValidating,
                  validationErrors,
                  nexosSummary,
                  exosStatus,
                  loadNexosSummary,
                  loadExosStatus,
                  refreshExosForProvider,
                  nexosRates: nexosRates || [],
                  showProviderModal,
                  setShowProviderModal,
                  editingProviderId,
                  setEditingProviderId,
                })}
              </motion.div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// RENDER SETTINGS TABS
// ============================================

interface SettingsTabProps {
  settings: any;
  updateSetting: (key: string, value: any) => void;
  updateModelIdentity: (identity: string, config: any) => void;
  saveSettings: () => Promise<void>;
  isLoading: boolean;
  providers: any[];
  addProvider: (name: string, apiKey: string) => Promise<void>;
  removeProvider: (providerId: string) => Promise<void>;
  validateProvider: (providerId: string) => Promise<boolean>;
  loadModels: (providerId: string) => Promise<void>;
  isValidating: Record<string, boolean>;
  validationErrors: Record<string, string>;
  nexosSummary: any;
  exosStatus: any[];
  loadNexosSummary: () => Promise<void>;
  loadExosStatus: () => Promise<void>;
  refreshExosForProvider: (providerName: string) => Promise<void>;
  nexosRates: any[];
  showProviderModal: boolean;
  setShowProviderModal: (show: boolean) => void;
  editingProviderId: string | null;
  setEditingProviderId: (id: string | null) => void;
}

function renderSettingsTab(tab: SettingsTabId, props: SettingsTabProps) {
  switch (tab) {
    case 'general': return <GeneralSettings {...props} />;
    case 'appearance': return <AppearanceSettings {...props} />;
    case 'consumption': return <ConsumptionSettings {...props} />;
    case 'models': return <ModelsSettings {...props} />;
    case 'reasoning': return <ReasoningSettings {...props} />;
    case 'studio': return <StudioSettings {...props} />;
    case 'notifications': return <NotificationsSettings {...props} />;
    case 'privacy': return <PrivacySettings {...props} />;
    case 'account': return <AccountSettings {...props} />;
    case 'about': return <AboutSettings {...props} />;
  }
}

// ============================================
// GENERAL SETTINGS
// ============================================

function GeneralSettings({ settings, updateSetting, saveSettings, isLoading }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Geral</CardTitle>
          <CardDescription>Configurações gerais do aplicativo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            label="Idioma"
            value={settings.language}
            onChange={e => updateSetting('language', e.target.value)}
            options={[
              { value: 'pt-BR', label: 'Português (Brasil)' },
              { value: 'en-US', label: 'English (US)' },
              { value: 'es-ES', label: 'Español' },
            ]}
          />
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Checkbox
              label="Iniciar automaticamente"
              description="Abrir Tremox ao iniciar o Windows"
              checked={settings.autoStart}
              onChange={e => updateSetting('autoStart', e.target.checked)}
            />
            <Checkbox
              label="Verificar atualizações"
              description="Verificar automaticamente por novas versões"
              checked={settings.checkUpdates}
              onChange={e => updateSetting('checkUpdates', e.target.checked)}
            />
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Dados</CardTitle>
          <CardDescription>Gerenciar dados locais</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button variant="outline" leftIcon={<Database className="w-4 h-4" />}>
            Exportar configurações
          </Button>
          <Button variant="outline" leftIcon={<Database className="w-4 h-4" />}>
            Importar configurações
          </Button>
          <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>
            Limpar todos os dados
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// APPEARANCE SETTINGS
// ============================================

function AppearanceSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Tema</CardTitle>
          <CardDescription>Escolha a aparência do aplicativo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            label="Tema"
            value={settings.theme}
            onChange={e => updateSetting('theme', e.target.value)}
            options={[
              { value: 'dark', label: 'Escuro' },
              { value: 'light', label: 'Claro' },
              { value: 'system', label: 'Sistema' },
            ]}
          />
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-tremox-text-secondary mb-2">Tamanho da fonte</label>
              <Input
                type="range"
                min="11"
                max="18"
                value={settings.fontSize}
                onChange={e => updateSetting('fontSize', parseInt(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-tremox-text-muted mt-1">{settings.fontSize}px</p>
            </div>
            
            <Select
              label="Densidade"
              value={settings.density}
              onChange={e => updateSetting('density', e.target.value)}
              options={[
                { value: 'compact', label: 'Compacta' },
                { value: 'comfortable', label: 'Confortável' },
                { value: 'spacious', label: 'Espaçosa' },
              ]}
            />
            
            <Checkbox
              label="Animações"
              description="Ativar transições e animações"
              checked={settings.animations}
              onChange={e => updateSetting('animations', e.target.checked)}
            />
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Fonte</CardTitle>
          <CardDescription>Família de fonte para interface e editor</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            label="Família de fonte"
            value={settings.fontFamily}
            onChange={e => updateSetting('fontFamily', e.target.value)}
            placeholder="Inter, JetBrains Mono, etc."
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// CONSUMPTION SETTINGS (NEXOS/EXOS)
// ============================================

function ConsumptionSettings({ 
  settings, 
  updateSetting, 
  nexosSummary, 
  exosStatus, 
  loadNexosSummary, 
  loadExosStatus,
  refreshExosForProvider,
  nexosRates,
}: SettingsTabProps) {
  const [rates, setRates] = useState(nexosRates || []);
  
  useEffect(() => {
    loadNexosSummary();
    loadExosStatus();
  }, []);
  
  return (
    <div className="space-y-6 max-w-4xl">
      {/* Nexos Balance */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <div>
            <CardTitle>Nexos - Créditos Internos</CardTitle>
            <CardDescription>Sistema de créditos do Tremox para rastreamento de custos</CardDescription>
          </div>
          <Button variant="primary" size="sm" onClick={loadNexosSummary} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Atualizar
          </Button>
        </CardHeader>
        <CardContent>
          {(nexosSummary as any) ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <StatCard label="Saldo Total" value={formatCost(nexosSummary.totalBalance)} icon={<DollarSign className="w-5 h-5 text-tremox-success" />} />
              <StatCard label="Gasto Total" value={formatCost(nexosSummary.totalSpent)} icon={<CreditCard className="w-5 h-5 text-tremox-error" />} />
              <StatCard label="Restante" value={formatCost(nexosSummary.remainingBalance)} icon={<Wallet className="w-5 h-5 text-tremox-primary" />} />
              <StatCard label="Chamadas" value={Object.values((nexosSummary as any).byIdentity || {}).reduce((a: number, b: { calls?: number }) => a + (b?.calls || 0), 0)} icon={<Zap className="w-5 h-5 text-tremox-warning" />} />
            </div>
          ) : (
            <div className="text-center py-8 text-tremox-text-muted">
              Carregando resumo Nexos...
            </div>
          )}
          
          {/* Rates Configuration */}
          <div className="border-t border-tremox-border pt-6">
            <h4 className="font-medium mb-4">Tarifas por Modelo (USD/1k tokens)</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-tremox-text-muted border-b border-tremox-border">
                    <th className="pb-2">Provedor</th>
                    <th className="pb-2">Modelo</th>
                    <th className="pb-2">Entrada</th>
                    <th className="pb-2">Saída</th>
                    <th className="pb-2">Moeda</th>
                    <th className="pb-2">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((rate: any) => (
                    <tr key={rate.id} className="border-b border-tremox-border/50">
                      <td className="py-2">{rate.providerName}</td>
                      <td className="py-2 font-mono">{rate.modelName}</td>
                      <td className="py-2">${rate.inputCostPer1k.toFixed(4)}</td>
                      <td className="py-2">${rate.outputCostPer1k.toFixed(4)}</td>
                      <td className="py-2">{rate.currency}</td>
                      <td className="py-2">
                        <Button variant="ghost" size="xs" onClick={() => {}}>Editar</Button>
                        <Button variant="ghost" size="xs" onClick={() => {}}>Excluir</Button>
                      </td>
                    </tr>
                  ))}
                  {rates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-tremox-text-muted">
                        Nenhuma tarifa configurada. Adicione tarifas para calcular custos Nexos automaticamente.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Button variant="outline" className="mt-4" leftIcon={<Plus className="w-4 h-4" />}>
              Adicionar Tarifa
            </Button>
          </div>
        </CardContent>
      </Card>
      
      {/* Exos Status */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <div>
            <CardTitle>Exos - Provedores Externos</CardTitle>
            <CardDescription>Status de saldo e limites dos provedores de IA configurados</CardDescription>
          </div>
          <Button variant="primary" size="sm" onClick={loadExosStatus} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Atualizar Todos
          </Button>
        </CardHeader>
        <CardContent>
          {exosStatus.length > 0 ? (
            <div className="space-y-3">
              {exosStatus.map(exos => (
                <ExosCard exos={exos} onRefresh={() => refreshExosForProvider(exos.providerName)} />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-tremox-text-muted">
              Nenhum provedor configurado ou dados não disponíveis.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-tremox-text-muted">{label}</p>
          <p className="text-2xl font-bold text-tremox-text">{value}</p>
        </div>
        <div className="p-2 bg-tremox-primary/10 rounded-lg">{icon}</div>
      </div>
    </Card>
  );
}

function ExosCard({ exos, onRefresh }: { exos: any; onRefresh: () => void }) {
  const providerInfo = PROVIDERS[exos.providerName as keyof typeof PROVIDERS];
  
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-tremox-bg-tertiary flex items-center justify-center">
            {providerInfo?.icon && React.createElement(providerInfo.icon, { className: "w-5 h-5" })}
          </div>
          <div>
            <p className="font-medium">{providerInfo?.displayName || exos.providerName}</p>
            <p className="text-sm text-tremox-text-muted">
              {exos.error ? 'Erro ao consultar' : 'Última verificação: ' + new Date(exos.lastCheckedAt).toLocaleString()}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {exos.balanceAvailable !== undefined && exos.limitTotal !== undefined && (
            <div className="w-48">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-tremox-text-muted">Usado</span>
                <span>{exos.percentageUsed?.toFixed(1)}%</span>
              </div>
              <Progress value={exos.percentageUsed || 0} max={100} size="sm" variant={exos.percentageUsed && exos.percentageUsed > 80 ? 'warning' : 'default'} />
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={onRefresh} aria-label="Atualizar">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>
      
      {exos.error && (
        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-tremox-error">
          {exos.error}
        </div>
      )}
      
      {exos.balanceAvailable !== undefined && (
        <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-tremox-text-muted">Disponível</p>
            <p className="font-medium">${exos.balanceAvailable?.toFixed(2)}</p>
          </div>
          {exos.balanceUsed !== undefined && (
            <div>
              <p className="text-tremox-text-muted">Usado</p>
              <p className="font-medium">${exos.balanceUsed?.toFixed(2)}</p>
            </div>
          )}
          {exos.limitTotal !== undefined && (
            <div>
              <p className="text-tremox-text-muted">Limite</p>
              <p className="font-medium">${exos.limitTotal?.toFixed(2)}</p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Progress({ value, max = 100, size = 'md', variant = 'default', className }: { value: number; max?: number; size?: 'sm' | 'md' | 'lg'; variant?: 'default' | 'success' | 'warning' | 'error'; className?: string }) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const variantStyles = {
    default: 'bg-tremox-primary',
    success: 'bg-tremox-success',
    warning: 'bg-tremox-warning',
    error: 'bg-tremox-error',
  };
  const sizeStyles = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' };
  
  return (
    <div className={cn('w-full bg-tremox-bg-tertiary rounded-full overflow-hidden', className)}>
      <div
        className={cn('transition-all duration-300 ease-out rounded-full', sizeStyles[size], variantStyles[variant])}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

// Import Wallet icon
import { Wallet } from 'lucide-react';

// ============================================
// MODELS SETTINGS
// ============================================

function ModelsSettings({ 
  settings, 
  updateModelIdentity, 
  providers, 
  loadModels 
}: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle>Identidades de IA</CardTitle>
          <CardDescription>Configure qual modelo cada identidade (Vex, Modus, Nyx) deve usar</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {(Object.keys(MODEL_IDENTITIES) as ModelIdentity[]).map(identity => {
            const identityInfo = MODEL_IDENTITIES[identity];
            const config = settings.modelIdentities[identity];
            const provider = providers.find(p => p.id === config.providerId);
            
            return (
              <Card key={identity} variant="outlined" className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1">
                    <div className={cn(
                      'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0',
                      identity === 'vex' && 'bg-tremox-success/20',
                      identity === 'modus' && 'bg-tremox-primary/20',
                      identity === 'nyx' && 'bg-tremox-accent/20',
                    )}>
                      <span className="text-xl font-bold">
                        {identity === 'vex' ? 'V' : identity === 'modus' ? 'M' : 'N'}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-semibold capitalize">{identityInfo.displayName}</h4>
                      <p className="text-sm text-tremox-text-muted">{identityInfo.description}</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Select
                    label="Provedor"
                    value={config.providerId}
                    onChange={e => updateModelIdentity(identity, { providerId: e.target.value, modelId: '' })}
                    options={providers.map(p => ({ value: p.id, label: p.displayName }))}
                    placeholder="Selecionar provedor"
                  />
                  
                  <Select
                    label="Modelo"
                    value={config.modelId}
                    onChange={e => updateModelIdentity(identity, { modelId: e.target.value })}
                    options={provider ? [] : [{ value: '', label: 'Selecione um provedor primeiro' }]}
                    placeholder="Selecionar modelo"
                    disabled={!provider}
                  />
                  
                  <Select
                    label="Raciocínio padrão"
                    value={config.reasoningLevel}
                    onChange={e => updateModelIdentity(identity, { reasoningLevel: e.target.value as any })}
                    options={Object.entries(REASONING_LEVELS).map(([k, v]) => ({ value: k as any, label: v.label }))}
                  />
                </div>
                
                {provider && (
                  <Button variant="ghost" size="sm" onClick={() => loadModels(provider.id)} leftIcon={<RefreshCw className="w-4 h-4" />}>
                    Atualizar modelos
                  </Button>
                )}
              </Card>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// REASONING SETTINGS
// ============================================

function ReasoningSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Níveis de Raciocínio</CardTitle>
          <CardDescription>Configure o comportamento padrão dos níveis de pensamento</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            label="Nível padrão"
            value={settings.defaultReasoningLevel}
            onChange={e => updateSetting('defaultReasoningLevel', e.target.value)}
            options={Object.entries(REASONING_LEVELS).map(([k, v]) => ({ value: k as any, label: v.label }))}
          />
          
          <Switch
            label="StudioMax"
            description="Habilitar modo StudioMax (raciocínio máximo exclusivo do Studio)"
            checked={settings.studioMaxEnabled}
            onChange={e => updateSetting('studioMaxEnabled', e.target.checked)}
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Detalhes dos Níveis</CardTitle>
          <CardDescription>Como cada nível afeta a geração de respostas</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(REASONING_LEVELS).map(([key, level]) => (
              <div key={key} className="flex items-center gap-3 p-3 bg-tremox-bg-tertiary/50 rounded-lg">
                <Badge variant={key === 'studiomax' ? 'primary' : 'outline'}>{level.label}</Badge>
                <p className="text-sm text-tremox-text-secondary flex-1">{level.description}</p>
                <span className="text-xs text-tremox-text-muted">
                  Suportado por: {level.supportedBy.join(', ')}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// STUDIO SETTINGS
// ============================================

function StudioSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Comandos Permitidos</CardTitle>
          <CardDescription>Lista de comandos que o agente pode executar sem confirmação</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            label="Allowlist (um por linha)"
            value={settings.studioAllowlist.join('\n')}
            onChange={e => updateSetting('studioAllowlist', e.target.value.split('\n').filter(Boolean))}
            minRows={6}
            placeholder="npm\nyarn\npnpm\ngit status\ngit diff\ncargo test"
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Comandos que Exigem Confirmação</CardTitle>
          <CardDescription>Comandos potencialmente destrutivos que sempre pedem confirmação</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            label="Comandos perigosos (um por linha)"
            value={settings.studioAgentConfig.requireConfirmationFor.join('\n')}
            onChange={e => updateSetting('studioAgentConfig', { ...settings.studioAgentConfig, requireConfirmationFor: e.target.value.split('\n').filter(Boolean) })}
            minRows={4}
            placeholder="rm -rf\ngit push --force\nnpm run clean"
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Configurações do Terminal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Shell padrão"
            value={settings.studioTerminalShell}
            onChange={e => updateSetting('studioTerminalShell', e.target.value)}
            placeholder="powershell, cmd, bash, zsh"
          />
          <Switch
            label="Auto-save"
            description="Salvar arquivos automaticamente ao mudar de aba"
            checked={settings.studioAutoSave}
            onChange={e => updateSetting('studioAutoSave', e.target.checked)}
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Configurações do Agente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              type="number"
              label="Max iterações"
              value={settings.studioAgentConfig.maxIterations}
              onChange={e => updateSetting('studioAgentConfig', { ...settings.studioAgentConfig, maxIterations: parseInt(e.target.value) })}
            />
            <Input
              type="number"
              label="Max leituras"
              value={settings.studioAgentConfig.maxFileReads}
              onChange={e => updateSetting('studioAgentConfig', { ...settings.studioAgentConfig, maxFileReads: parseInt(e.target.value) })}
            />
            <Input
              type="number"
              label="Max escritas"
              value={settings.studioAgentConfig.maxFileWrites}
              onChange={e => updateSetting('studioAgentConfig', { ...settings.studioAgentConfig, maxFileWrites: parseInt(e.target.value) })}
            />
          </div>
          <Input
            type="number"
            label="Timeout (ms)"
            value={settings.studioAgentConfig.timeoutMs}
            onChange={e => updateSetting('studioAgentConfig', { ...settings.studioAgentConfig, timeoutMs: parseInt(e.target.value) })}
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// NOTIFICATIONS SETTINGS
// ============================================

function NotificationsSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Notificações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Switch
            label="Ativar notificações"
            description="Mostrar notificações toast no aplicativo"
            checked={settings.notificationsEnabled}
            onChange={e => updateSetting('notificationsEnabled', e.target.checked)}
          />
          <Switch
            label="Sons"
            description="Reproduzir som ao receber notificações"
            checked={settings.notificationSound}
            onChange={e => updateSetting('notificationSound', e.target.checked)}
          />
          <Switch
            label="Notificações do sistema"
            description="Mostrar notificações nativas do Windows"
            checked={settings.desktopNotifications}
            onChange={e => updateSetting('desktopNotifications', e.target.checked)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// PRIVACY SETTINGS
// ============================================

function PrivacySettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Privacidade</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Switch
            label="Telemetria anônima"
            description="Enviar dados de uso anônimos para melhorar o produto"
            checked={settings.telemetryEnabled}
            onChange={e => updateSetting('telemetryEnabled', e.target.checked)}
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Logs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            label="Nível de log"
            value={settings.logLevel}
            onChange={e => updateSetting('logLevel', e.target.value)}
            options={[
              { value: 'debug', label: 'Debug' },
              { value: 'info', label: 'Info' },
              { value: 'warn', label: 'Warning' },
              { value: 'error', label: 'Error' },
            ]}
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Retenção de Dados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            type="number"
            label="Dias de retenção"
            value={settings.dataRetentionDays}
            onChange={e => updateSetting('dataRetentionDays', parseInt(e.target.value))}
            min={1}
            max={365}
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Segurança</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button variant="outline" leftIcon={<Shield className="w-4 h-4" />}>
            Gerenciar credenciais salvas
          </Button>
          <Button variant="outline" leftIcon={<Key className="w-4 h-4" />}>
            Rotacionar chaves de criptografia
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// ACCOUNT SETTINGS
// ============================================

function AccountSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Conta</CardTitle>
          <CardDescription>Gerencie sua conta e sincronização</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-tremox-bg-tertiary/50 rounded-lg">
            <p className="text-tremox-text-secondary">Funcionalidade de conta será implementada em versão futura.</p>
            <p className="text-sm text-tremox-text-muted mt-2">Incluirá: login, sincronização de configurações, backup na nuvem.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// ABOUT SETTINGS
// ============================================

function AboutSettings({ settings, updateSetting }: SettingsTabProps) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Sobre o Tremox Desktop</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4 p-4 bg-tremox-bg-tertiary/50 rounded-lg">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-tremox-primary to-tremox-accent flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Tremox Desktop</h3>
              <p className="text-tremox-text-secondary">Versão 0.1.0-alpha</p>
              <p className="text-sm text-tremox-text-muted mt-1">Aplicativo de IA para desenvolvimento autônomo</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-tremox-text-muted">Tauri</p>
              <p className="font-mono">2.x</p>
            </div>
            <div>
              <p className="text-tremox-text-muted">React</p>
              <p className="font-mono">18.x</p>
            </div>
            <div>
              <p className="text-tremox-text-muted">Rust</p>
              <p className="font-mono">1.75+</p>
            </div>
            <div>
              <p className="text-tremox-text-muted">SQLite</p>
              <p className="font-mono">3.x</p>
            </div>
          </div>
          
          <div className="border-t border-tremox-border pt-4">
            <h4 className="font-medium mb-3">Licenças</h4>
            <p className="text-sm text-tremox-text-muted">
              Este software inclui código de código aberto. Consulte a documentação para licenças completas.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// PROVIDERS PAGE
// ============================================

export function ProvidersPage() {
  const { activeSection, setActiveSection } = useUIStore();
  const { providers, addProvider, removeProvider, validateProvider, loadModels, isValidating, validationErrors, getModels } = useProvidersStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProviderKey, setNewProviderKey] = useState('');
  const [selectedProviderType, setSelectedProviderType] = useState<ProviderName>('openai');
  
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar onSectionChange={setActiveSection} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header 
          title="Provedores" 
          actions={
            <Button variant="primary" onClick={() => setShowAddModal(true)} leftIcon={<Plus className="w-4 h-4" />}>
              Adicionar Provedor
            </Button>
          }
        />
        <div className="flex-1 overflow-auto p-6">
          {providers.length === 0 ? (
            <EmptyProvidersState onAddClick={() => setShowAddModal(true)} />
          ) : (
            <div className="space-y-4 max-w-4xl">
              {providers.map(provider => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  models={getModels(provider.id)}
                  isValidating={isValidating[provider.id]}
                  error={validationErrors[provider.id]}
                  onValidate={() => validateProvider(provider.id)}
                  onRemove={() => removeProvider(provider.id)}
                  onRefreshModels={() => loadModels(provider.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      
      {/* Add Provider Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setNewProviderKey(''); }}
        title="Adicionar Provedor"
        size="md"
      >
        <NeonProviderForm
          providerType={selectedProviderType}
          onProviderTypeChange={setSelectedProviderType}
          apiKey={newProviderKey}
          onApiKeyChange={setNewProviderKey}
          onSubmit={async (type, key) => {
            await addProvider(type, key);
            setShowAddModal(false);
            setNewProviderKey('');
          }}
        />
      </Modal>
    </div>
  );
}

function EmptyProvidersState({ onAddClick }: { onAddClick: () => void }) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center p-8 max-w-md">
        <Server className="w-16 h-16 mx-auto mb-4 text-tremox-text-muted" />
        <h2 className="text-xl font-semibold text-tremox-text mb-2">Nenhum provedor configurado</h2>
        <p className="text-tremox-text-secondary mb-6">
          Adicione uma chave de API para começar a usar modelos de IA.
        </p>
        <Button variant="primary" size="lg" onClick={onAddClick} leftIcon={<Plus className="w-4 h-4" />}>
          Adicionar Provedor
        </Button>
      </div>
    </div>
  );
}

function ProviderCard({ 
  provider, 
  models, 
  isValidating, 
  error, 
  onValidate, 
  onRemove, 
  onRefreshModels 
}: {
  provider: any;
  models: any[];
  isValidating: boolean;
  error: string;
  onValidate: () => void;
  onRemove: () => void;
  onRefreshModels: () => void;
}) {
  const [showModels, setShowModels] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  
  const menuItems: DropdownItem[] = [
    { type: 'item', label: 'Validar conexão', onClick: onValidate, icon: <RefreshCw className="w-4 h-4" />, disabled: isValidating },
    { type: 'item', label: 'Atualizar modelos', onClick: onRefreshModels, icon: <RotateCcw className="w-4 h-4" /> },
    { type: 'divider' },
    { type: 'item', label: 'Remover', onClick: onRemove, icon: <Trash2 className="w-4 h-4" />, danger: true },
  ];
  
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-tremox-primary/10 flex items-center justify-center flex-shrink-0">
            {provider.icon && React.createElement(provider.icon, { className: 'w-6 h-6 text-tremox-primary' })}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold">{provider.displayName}</h4>
              {isValidating && <Loader2 className="w-4 h-4 animate-spin text-tremox-primary" />}
              {!isValidating && error && <AlertCircle className="w-4 h-4 text-tremox-error" />}
              {!isValidating && !error && <CheckCircle className="w-4 h-4 text-tremox-success" />}
            </div>
            <p className="text-sm text-tremox-text-muted">{provider.description}</p>
            {provider.baseUrl && <p className="text-xs text-tremox-text-muted font-mono">{provider.baseUrl}</p>}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowModels(!showModels)} aria-label={showModels ? 'Ocultar modelos' : 'Mostrar modelos'}>
            <ChevronDown className={cn('w-4 h-4 transition-transform', showModels && 'rotate-180')} />
          </Button>
          <Dropdown trigger={
            <Button variant="ghost" size="sm" aria-label="Mais opções">
              <MoreVertical className="w-4 h-4" />
            </Button>
          } items={menuItems} align="right" />
        </div>
      </div>
      
      {error && (
        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-tremox-error">
          {error}
        </div>
      )}
      
      <AnimatePresence>
        {showModels && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-tremox-text-muted">Modelos disponíveis ({models.length})</span>
              <Button variant="ghost" size="xs" onClick={onRefreshModels} leftIcon={<RotateCcw className="w-3 h-3" />}>
                Atualizar
              </Button>
            </div>
            {models.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {models.map((model: any) => (
                  <Badge key={model.id} variant="outline" size="sm">
                    {model.displayName || model.id}
                    {model.supportsReasoning && <Brain className="w-3 h-3 ml-1" />}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-tremox-text-muted">Nenhum modelo carregado. Clique em "Atualizar modelos".</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}