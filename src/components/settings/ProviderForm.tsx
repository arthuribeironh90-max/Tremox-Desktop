// ============================================
// FORMULÁRIO DE PROVEDOR (NVIDIA NIM, etc.)
// ============================================

import React, { useState } from 'react';
import { cn } from '../../utils';
import { PROVIDERS, ProviderName } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select, SelectOption } from '../ui/Input';
import { Loader2, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react';

interface ProviderFormProps {
  providerType: ProviderName;
  onProviderTypeChange: (type: ProviderName) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  onSubmit: (type: ProviderName, key: string) => Promise<void>;
  isLoading?: boolean;
}

export function NeonProviderForm({ 
  providerType, 
  onProviderTypeChange, 
  apiKey, 
  onApiKeyChange, 
  onSubmit, 
  isLoading = false 
}: ProviderFormProps) {
  const [showKey, setShowKey] = useState(false);
  const [validationStatus, setValidationStatus] = useState<'idle' | 'validating' | 'valid' | 'invalid'>('idle');
  const [validationError, setValidationError] = useState<string>('');
  
  const providerInfo = PROVIDERS[providerType];
  const providerOptions: SelectOption[] = Object.entries(PROVIDERS).map(([key, value]) => ({
    value: key as ProviderName,
    label: value.displayName,
  }));
  
  const handleValidate = async () => {
    if (!apiKey.trim()) {
      setValidationStatus('invalid');
      setValidationError('Insira uma chave de API');
      return;
    }
    
    setValidationStatus('validating');
    setValidationError('');
    
    try {
      // TODO: Chamar backend para validar
      // const result = await invoke('provider_validate_temp', { provider: providerType, apiKey });
      // Simulação para desenvolvimento
      await new Promise(r => setTimeout(r, 1500));
      
      setValidationStatus('valid');
      setValidationError('Chave válida!');
    } catch (error) {
      setValidationStatus('invalid');
      setValidationError(String(error));
    }
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;
    await onSubmit(providerType, apiKey);
  };
  
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Provider Selector */}
      <div>
        <label className="block text-sm font-medium text-tremox-text-secondary mb-2">
          Tipo de Provedor
        </label>
        <Select
          value={providerType}
          onChange={e => onProviderTypeChange(e.target.value as ProviderName)}
          options={providerOptions}
          className="w-full"
        />
      </div>
      
      {/* Provider Info */}
      <div className="p-4 bg-tremox-bg-tertiary/50 rounded-lg border border-tremox-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-tremox-primary/10 flex items-center justify-center flex-shrink-0">
            {providerInfo.icon && React.createElement(providerInfo.icon, { className: 'w-5 h-5 text-tremox-primary' })}
          </div>
          <div>
            <h4 className="font-medium">{providerInfo.displayName}</h4>
            <p className="text-sm text-tremox-text-muted">{providerInfo.description}</p>
          </div>
        </div>
        {providerInfo.baseUrl && (
          <p className="mt-2 text-xs text-tremox-text-muted font-mono">{providerInfo.baseUrl}</p>
        )}
      </div>
      
      {/* API Key Input */}
      <div>
        <label className="block text-sm font-medium text-tremox-text-secondary mb-2">
          Chave de API
        </label>
        <div className="relative">
          <Input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={e => onApiKeyChange(e.target.value)}
            placeholder={`Chave da API ${providerInfo.displayName}`}
            leftIcon={<Lock className="w-4 h-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="text-tremox-text-muted hover:text-tremox-text transition-colors p-1"
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
            className={cn(
              validationStatus === 'valid' && 'border-tremox-success',
              validationStatus === 'invalid' && 'border-tremox-error'
            )}
          />
        </div>
        {(validationStatus === 'validating' || validationStatus === 'valid' || validationStatus === 'invalid') && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            {validationStatus === 'validating' && <Loader2 className="w-4 h-4 animate-spin text-tremox-primary" />}
            {validationStatus === 'valid' && <CheckCircle className="w-4 h-4 text-tremox-success" />}
            {validationStatus === 'invalid' && <AlertCircle className="w-4 h-4 text-tremox-error" />}
            <span className={cn(
              validationStatus === 'valid' && 'text-tremox-success',
              validationStatus === 'invalid' && 'text-tremox-error',
              validationStatus === 'validating' && 'text-tremox-primary'
            )}>
              {validationError || (validationStatus === 'validating' ? 'Validando...' : '')}
            </span>
          </div>
        )}
        <p className="mt-1 text-xs text-tremox-text-muted">
          A chave será armazenada de forma segura no Windows Credential Manager (DPAPI).
        </p>
      </div>
      
      {/* Submit Buttons */}
      <div className="flex justify-end gap-2 pt-4 border-t border-tremox-border">
        <Button type="button" variant="ghost" onClick={handleValidate} disabled={isLoading || !apiKey.trim()}>
          Validar Conexão
        </Button>
        <Button type="submit" variant="primary" loading={isLoading} disabled={!apiKey.trim()}>
          Adicionar Provedor
        </Button>
      </div>
    </form>
  );
}

// Lock icon inline
function Lock({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  );
}