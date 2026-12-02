// ============================================
// TABS COMPONENT
// ============================================

import React from 'react';
import { cn } from '../../utils';

interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  badge?: string | number;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  variant?: 'default' | 'pills' | 'underline';
  className?: string;
}

export function Tabs({ tabs, activeTab, onChange, variant = 'default', className }: TabsProps) {
  const variantStyles = {
    default: `
      border-b border-tremox-border
      data-[state=active]:border-tremox-primary data-[state=active]:text-tremox-primary
      hover:text-tremox-text
    `,
    pills: `
      data-[state=active]:bg-tremox-primary data-[state=active]:text-white
      hover:bg-tremox-bg-tertiary
    `,
    underline: `
      border-b-2 border-transparent
      data-[state=active]:border-tremox-primary data-[state=active]:text-tremox-primary
      hover:text-tremox-text
    `,
  };
  
  return (
    <div className={cn('flex gap-1', variant === 'default' && 'border-b border-tremox-border', className)} role="tablist">
      {tabs.map(tab => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`${tab.id}-panel`}
          id={`${tab.id}-trigger`}
          disabled={tab.disabled}
          onClick={() => !tab.disabled && onChange(tab.id)}
          className={cn(
            'px-4 py-2 text-sm font-medium transition-colors duration-200',
            'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:ring-offset-2 focus:ring-offset-tremox-bg',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            'relative',
            variantStyles[variant],
            activeTab === tab.id ? 'data-[state=active]' : ''
          )}
        >
          {tab.icon && <span className="flex items-center gap-2">{tab.icon}</span>}
          {tab.label}
          {tab.badge && (
            <span className={cn(
              'ml-2 px-1.5 py-0.5 text-xs rounded-full',
              activeTab === tab.id 
                ? 'bg-tremox-primary/20 text-tremox-primary' 
                : 'bg-tremox-bg-tertiary text-tremox-text-muted'
            )}>
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

interface TabPanelProps {
  id: string;
  activeTab: string;
  children: React.ReactNode;
  className?: string;
}

export function TabPanel({ id, activeTab, children, className }: TabPanelProps) {
  if (activeTab !== id) return null;
  
  return (
    <div
      role="tabpanel"
      id={`${id}-panel`}
      aria-labelledby={`${id}-trigger`}
      className={cn('animate-fade-in', className)}
    >
      {children}
    </div>
  );
}