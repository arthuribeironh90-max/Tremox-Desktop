// ============================================
// SIDEBAR, HEADER, LAYOUT COMPONENTS
// ============================================

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../utils';
import { useUIStore, useSettingsStore } from '../../stores';
import { SIDEBAR_SECTIONS, SidebarSection } from '../../types';
import {
  MessageSquare,
  Terminal,
  Settings,
  Server,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Menu,
  Moon,
  Sun,
  User,
  LogOut,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Card';
import { Dropdown, DropdownItem } from '../ui/Modal';
import { Avatar } from '../ui/Card';

// ============================================
// SIDEBAR PRINCIPAL
// ============================================

export function Sidebar({ onSectionChange }: { onSectionChange: (section: SidebarSection['id']) => void }) {
  const { activeSection, sidebarCollapsed, toggleSidebar } = useUIStore();
  const [hovered, setHovered] = useState(false);
  
  const isExpanded = !sidebarCollapsed || hovered;
  
  return (
    <motion.aside
      initial={false}
      animate={{ width: sidebarCollapsed ? 64 : 260 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={cn(
        'flex flex-col bg-tremox-bg border-r border-tremox-border',
        'overflow-hidden relative z-20'
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Logo / Brand */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-tremox-border flex-shrink-0">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: [0, -5, 5, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
            className="w-8 h-8 rounded-lg bg-gradient-to-br from-tremox-primary to-tremox-accent flex items-center justify-center flex-shrink-0"
          >
            <Sparkles className="w-5 h-5 text-white" />
          </motion.div>
          
          <AnimatePresence mode="wait">
            {isExpanded && (
              <motion.span
                key="title"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="font-bold text-lg text-tremox-text whitespace-nowrap"
              >
                Tremox
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          className="flex-shrink-0"
        >
          {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1" role="navigation" aria-label="Navegação principal">
        {SIDEBAR_SECTIONS.map(section => {
          const isActive = activeSection === section.id;
          const Icon = getIcon(section.icon);
          
          return (
            <Tooltip key={section.id} content={section.label} position="right" delay={150}>
              <Button
                variant={isActive ? 'primary' : 'ghost'}
                size="md"
                fullWidth={true}
                leftIcon={<Icon className="w-5 h-5 flex-shrink-0" />}
                onClick={() => onSectionChange(section.id)}
                className={cn(
                  'justify-start gap-3',
                  isActive && 'shadow-md',
                  !isExpanded && 'px-3'
                )}
                style={{ opacity: isExpanded ? 1 : 0 }}
              >
                <AnimatePresence mode="wait">
                  {isExpanded && (
                    <motion.span
                      key="label"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="font-medium"
                    >
                      {section.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                {section.badge && (
                  <span className={cn(
                    'ml-auto px-1.5 py-0.5 text-xs rounded-full',
                    isActive 
                      ? 'bg-white/20 text-white' 
                      : 'bg-tremox-bg-tertiary text-tremox-text-muted'
                  )}>
                    {section.badge}
                  </span>
                )}
              </Button>
            </Tooltip>
          );
        })}
      </nav>
      
      {/* Footer - Version / Status */}
      <div className="p-3 border-t border-tremox-border flex-shrink-0">
        <AnimatePresence mode="wait">
          {isExpanded && (
            <motion.div
              key="footer"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="text-xs text-tremox-text-muted flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-tremox-success" />
              <span>v0.1.0-alpha</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}

function getIcon(name: string) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    'message-square': MessageSquare,
    'terminal': Terminal,
    'settings': Settings,
    'server': Server,
  };
  return icons[name] || MessageSquare;
}

// ============================================
// HEADER SUPERIOR
// ============================================

interface HeaderProps {
  onMenuClick?: () => void;
  title?: string;
  actions?: React.ReactNode;
}

export function Header({ onMenuClick, title, actions }: HeaderProps) {
  const { settings, updateSetting } = useSettingsStore();
  const theme = settings.theme;
  
  const userMenuItems: DropdownItem[] = [
    { type: 'item', label: 'Perfil', onClick: () => {}, icon: <User className="w-4 h-4" /> },
    { type: 'divider' },
    { 
      type: 'item',
      label: theme === 'dark' ? 'Tema claro' : 'Tema escuro', 
      onClick: () => updateSetting('theme', theme === 'dark' ? 'light' : 'dark'),
      icon: theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
    },
    { type: 'divider' },
    { type: 'item', label: 'Sair', onClick: () => {}, icon: <LogOut className="w-4 h-4" />, danger: true },
  ];
  
  return (
    <header className="h-12 bg-tremox-bg/80 backdrop-blur-lg border-b border-tremox-border flex items-center justify-between px-4 z-30 sticky top-0">
      <div className="flex items-center gap-4">
        {onMenuClick && (
          <Button variant="ghost" size="sm" onClick={onMenuClick} aria-label="Abrir menu">
            <Menu className="w-5 h-5" />
          </Button>
        )}
        
        {title && (
          <h1 className="text-lg font-semibold text-tremox-text truncate max-w-md">
            {title}
          </h1>
        )}
      </div>
      
      <div className="flex items-center gap-2">
        {actions}
        
        <Dropdown
          trigger={
            <Button variant="ghost" size="sm" aria-label="Menu do usuário">
              <Avatar name="Usuário" size="sm" />
            </Button>
          }
          items={userMenuItems}
          align="right"
        />
      </div>
    </header>
  );
}

// ============================================
// LAYOUT PRINCIPAL
// ============================================

import { Outlet } from 'react-router-dom';

interface MainLayoutProps {
  sidebar?: React.ReactNode;
  header?: React.ReactNode;
  children: React.ReactNode;
}

export function MainLayout({ sidebar, header, children }: MainLayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-tremox-bg">
      {sidebar}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {header}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

// ============================================
// PAGE CONTAINER
// ============================================

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function PageContainer({ children, className, maxWidth = '2xl', padding = 'lg' }: PageContainerProps) {
  const maxWidthStyles = {
    sm: 'max-w-3xl',
    md: 'max-w-4xl',
    lg: 'max-w-5xl',
    xl: 'max-w-6xl',
    '2xl': 'max-w-7xl',
    full: 'max-w-full',
  };
  
  const paddingStyles = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };
  
  return (
    <div className={cn(
      'mx-auto w-full',
      maxWidthStyles[maxWidth],
      paddingStyles[padding],
      className
    )}>
      {children}
    </div>
  );
}

// ============================================
// SECTION / PAGE HEADER
// ============================================

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  breadcrumbs?: Array<{ label: string; onClick?: () => void }>;
}

export function PageHeader({ title, description, action, breadcrumbs }: PageHeaderProps) {
  return (
    <div className="mb-8">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-4 flex items-center gap-2 text-sm text-tremox-text-muted" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-2">
              {i > 0 && <span className="text-tremox-text-muted">/</span>}
              {crumb.onClick ? (
                <button
                  onClick={crumb.onClick}
                  className="hover:text-tremox-text transition-colors"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="font-medium text-tremox-text">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-tremox-text">{title}</h1>
          {description && (
            <p className="mt-1 text-tremox-text-secondary">{description}</p>
          )}
        </div>
        {action && <div className="flex-shrink-0 mt-1">{action}</div>}
      </div>
    </div>
  );
}