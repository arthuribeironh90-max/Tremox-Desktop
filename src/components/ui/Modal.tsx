// ============================================
// COMPONENTES MODAL / DRAWER / TOAST / DROPDOWN
// ============================================

import React, { forwardRef, useEffect, useRef, useState, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils';
import { Button } from './Button';
import { X, ChevronDown, Check, Loader2 } from 'lucide-react';

// ============================================
// MODAL
// ============================================

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  footer?: React.ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  footer,
}: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      document.body.style.overflow = 'hidden';
      modalRef.current?.focus();
    } else {
      document.body.style.overflow = '';
      previousActiveElement.current?.focus();
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape' && closeOnEscape) {
        onClose();
      }
      if (e.key === 'Tab') {
        const focusableElements = modalRef.current?.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements && focusableElements.length > 0) {
          const first = focusableElements[0] as HTMLElement;
          const last = focusableElements[focusableElements.length - 1] as HTMLElement;
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);
  
  if (!isOpen) return null;
  
  const sizeStyles = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    full: 'max-w-4xl',
  };
  
  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
      aria-describedby={description ? 'modal-description' : undefined}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
        onClick={closeOnOverlayClick ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        ref={modalRef}
        tabIndex={-1}
        className={cn(
          'relative w-full bg-tremox-bg-secondary border border-tremox-border rounded-xl shadow-xl',
          'animate-scale-in',
          'focus:outline-none',
          sizeStyles[size]
        )}
      >
        {(title || showCloseButton) && (
          <div className="flex items-start justify-between p-4 border-b border-tremox-border">
            <div>
              {title && (
                <h2 id="modal-title" className="text-lg font-semibold text-tremox-text">
                  {title}
                </h2>
              )}
              {description && (
                <p id="modal-description" className="mt-1 text-sm text-tremox-text-secondary">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                aria-label="Fechar modal"
                className="flex-shrink-0 mt-0.5"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
        <div className="p-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 p-4 border-t border-tremox-border">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
  
  return createPortal(modalContent, document.body);
}

// ============================================
// CONFIRMATION MODAL
// ============================================

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
  loading?: boolean;
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primary',
  loading = false,
}: ConfirmModalProps) {
  const handleConfirm = async () => {
    await onConfirm();
    onClose();
  };
  
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <p className="text-tremox-text-secondary">{message}</p>
      <div className="flex justify-end gap-2 mt-6" slot="footer">
        <Button variant="ghost" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={handleConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

// ============================================
// DRAWER (Slide-over panel)
// ============================================

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  position?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg' | 'full';
  showCloseButton?: boolean;
}

export function Drawer({
  isOpen,
  onClose,
  title,
  children,
  position = 'right',
  size = 'md',
  showCloseButton = true,
}: DrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
  
  if (!isOpen) return null;
  
  const sizeStyles = {
    sm: 'w-72',
    md: 'w-96',
    lg: 'max-w-md',
    full: 'max-w-2xl',
  };
  
  const positionStyles = {
    left: 'left-0',
    right: 'right-0',
  };
  
  const drawerContent = (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-labelledby={title ? 'drawer-title' : undefined}>
      <div className="fixed inset-0 bg-black/30 animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        ref={drawerRef}
        tabIndex={-1}
        className={cn(
          'fixed top-0 bottom-0 bg-tremox-bg-secondary border-tremox-border shadow-xl flex flex-col animate-slide-in-right',
          positionStyles[position],
          sizeStyles[size]
        )}
      >
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between p-4 border-b border-tremox-border flex-shrink-0">
            {title && <h2 id="drawer-title" className="text-lg font-semibold text-tremox-text">{title}</h2>}
            {showCloseButton && (
              <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fechar painel">
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
        <div className="flex-1 overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
  
  return createPortal(drawerContent, document.body);
}

// ============================================
// TOAST
// ============================================

interface ToastProps {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
  onClose: (id: string) => void;
  action?: { label: string; onClick: () => void };
}

export function Toast({ id, type, title, message, duration = 5000, onClose, action }: ToastProps) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
  
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setExiting(true);
        setTimeout(() => {
          setVisible(false);
          onClose(id);
        }, 200);
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, id, onClose]);
  
  if (!visible) return null;
  
  const typeStyles = {
    success: 'border-tremox-success bg-green-500/10',
    error: 'border-tremox-error bg-red-500/10',
    warning: 'border-tremox-warning bg-yellow-500/10',
    info: 'border-tremox-primary bg-tremox-primary/10',
  };
  
  const typeIcons = {
    success: <Check className="w-5 h-5 text-tremox-success" />,
    error: <X className="w-5 h-5 text-tremox-error" />,
    warning: <svg className="w-5 h-5 text-tremox-warning" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>,
    info: <svg className="w-5 h-5 text-tremox-primary" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>,
  };
  
  return (
    <div
      className={cn(
        'flex items-start gap-3 p-4 rounded-lg border shadow-lg animate-slide-in-right',
        typeStyles[type],
        exiting && 'animate-fade-out translate-x-full opacity-0'
      )}
      role="alert"
      aria-live="polite"
    >
      <div className="flex-shrink-0 mt-0.5">{typeIcons[type]}</div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-tremox-text">{title}</p>
        {message && <p className="mt-1 text-sm text-tremox-text-secondary">{message}</p>}
      </div>
      <div className="flex items-center gap-2">
        {action && (
          <Button variant="ghost" size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        )}
        <Button variant="ghost" size="xs" onClick={() => { setExiting(true); setTimeout(() => { setVisible(false); onClose(id); }, 200); }} aria-label="Fechar notificação">
          <X className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// ============================================
// TOAST CONTAINER
// ============================================

interface ToastContainerProps {
  toasts: Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message?: string;
    duration?: number;
    action?: { label: string; onClick: () => void };
  }>;
  onClose: (id: string) => void;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}

export function ToastContainer({ toasts, onClose, position = 'top-right' }: ToastContainerProps) {
  const positionStyles = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
  };
  
  return (
    <div
      className={cn(
        'fixed z-50 flex flex-col gap-2 pointer-events-none',
        positionStyles[position]
      )}
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map(toast => (
        <div key={toast.id} className="pointer-events-auto w-full max-w-sm">
          <Toast {...toast} onClose={onClose} />
        </div>
      ))}
    </div>
  );
}

// ============================================
// DROPDOWN MENU
// ============================================

export type DropdownItem = 
  | { type: 'item'; label: string; onClick: () => void; icon?: React.ReactNode; disabled?: boolean; danger?: boolean; shortcut?: string }
  | { type: 'divider' }
  | { type: 'submenu'; label: string; icon?: React.ReactNode; items: DropdownItem[] };

interface DropdownProps {
  trigger: React.ReactElement;
  items: DropdownItem[];
  align?: 'left' | 'right';
  offset?: number;
}

export function Dropdown({ trigger, items, align = 'right', offset = 4 }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);
  
  const isDivider = (item: DropdownItem): item is { type: 'divider' } => item.type === 'divider';
  const isSubmenu = (item: DropdownItem): item is { type: 'submenu'; label: string; icon?: React.ReactNode; items: DropdownItem[] } => item.type === 'submenu';
  const isItem = (item: DropdownItem): item is { type: 'item'; label: string; onClick: () => void; icon?: React.ReactNode; disabled?: boolean; danger?: boolean; shortcut?: string } => item.type === 'item';

  const renderItems = (items: DropdownItem[], depth = 0) => (
    <ul className="py-1" role="menu">
      {items.map((item, index) => {
        if (isDivider(item)) {
          return <li key={`divider-${index}`} className="h-px bg-tremox-border my-1" role="separator" />;
        }
        
        if (isSubmenu(item)) {
          const submenuItem = item as { type: 'submenu'; label: string; icon?: React.ReactNode; items: DropdownItem[]; disabled?: boolean };
          return (
            <li key={submenuItem.label} className="relative">
              <button
                className={cn(
                  'w-full px-3 py-2 text-left text-sm flex items-center gap-2',
                  'text-tremox-text hover:bg-tremox-bg-tertiary',
                  'focus:outline-none focus:bg-tremox-bg-tertiary',
                  submenuItem.disabled && 'opacity-50 cursor-not-allowed'
                )}
                role="menuitem"
                aria-haspopup="true"
                aria-expanded={false}
                disabled={submenuItem.disabled}
              >
                {submenuItem.icon && <span className="w-4 h-4 flex-shrink-0">{submenuItem.icon}</span>}
                <span className="flex-1">{submenuItem.label}</span>
                <ChevronDown className="w-4 h-4 text-tremox-text-muted" />
              </button>
              {/* Submenu would go here - simplified for now */}
            </li>
          );
        }
        
        if (isItem(item)) {
          const menuItem = item as { type: 'item'; label: string; onClick: () => void; icon?: React.ReactNode; disabled?: boolean; danger?: boolean; shortcut?: string };
          return (
            <li key={menuItem.label}>
              <button
                className={cn(
                  'w-full px-3 py-2 text-left text-sm flex items-center gap-2',
                  menuItem.danger ? 'text-tremox-error hover:bg-red-500/10' : 'text-tremox-text hover:bg-tremox-bg-tertiary',
                  'focus:outline-none focus:bg-tremox-bg-tertiary',
                  menuItem.disabled && 'opacity-50 cursor-not-allowed'
                )}
                role="menuitem"
                disabled={menuItem.disabled}
                onClick={() => { menuItem.onClick(); setIsOpen(false); }}
              >
                {menuItem.icon && <span className="w-4 h-4 flex-shrink-0">{menuItem.icon}</span>}
                <span className="flex-1">{menuItem.label}</span>
                {menuItem.shortcut && <span className="text-xs text-tremox-text-muted ml-auto">{menuItem.shortcut}</span>}
              </button>
            </li>
          );
        }
        
        return null;
      })}
    </ul>
  );
  
  return (
    <div className="relative inline-block" onClick={() => setIsOpen(!isOpen)}>
      <div ref={triggerRef} onClick={() => setIsOpen(!isOpen)} aria-haspopup="true" aria-expanded={isOpen}>
        {trigger}
      </div>
      {isOpen && (
        <div
          ref={dropdownRef}
          className={cn(
            'absolute z-50 mt-1 min-w-[200px] bg-tremox-bg-secondary border border-tremox-border rounded-lg shadow-lg',
            'animate-scale-in',
            align === 'right' ? 'right-0' : 'left-0'
          )}
          role="menu"
        >
          {renderItems(items)}
        </div>
      )}
    </div>
  );
}

// ============================================
// TABS
// ============================================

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

// ============================================
// LOADING / SKELETON
// ============================================

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
  lines?: number;
}

export function Skeleton({ variant = 'text', width, height, lines, className, ...props }: SkeletonProps) {
  if (variant === 'circular') {
    return (
      <div
        className={cn('animate-pulse rounded-full bg-tremox-border-light', className)}
        style={{ width, height, minWidth: width, minHeight: height }}
        {...props}
      />
    );
  }
  
  if (variant === 'rectangular') {
    return (
      <div
        className={cn('animate-pulse rounded-lg bg-tremox-border-light', className)}
        style={{ width, height }}
        {...props}
      />
    );
  }
  
  // Text variant - multiple lines
  const lineCount = lines || 3;
  return (
    <div className={cn('space-y-2', className)} {...props}>
      {Array.from({ length: lineCount }, (_, i) => (
        <div
          key={i}
          className="animate-pulse h-4 bg-tremox-border-light rounded"
          style={{
            width: i === lineCount - 1 && width ? width : '100%',
            minWidth: i === lineCount - 1 && width ? width : undefined,
          }}
        />
      ))}
    </div>
  );
}

interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  size?: 'sm' | 'md' | 'lg';
}

export function Spinner({ size = 'md', className, ...props }: SpinnerProps) {
  const sizeStyles = {
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-8 h-8 border-3',
  };
  
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { onCopy, ...restProps } = props;
  return (
    <svg
      className={cn('animate-spin text-tremox-primary', sizeStyles[size], className)}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...restProps}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

// ============================================
// PROGRESS
// ============================================

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  showLabel?: boolean;
  variant?: 'default' | 'success' | 'warning' | 'error';
  size?: 'sm' | 'md' | 'lg';
}

export function Progress({ value, max = 100, showLabel = false, variant = 'default', size = 'md', className, ...props }: ProgressProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  
  const variantStyles = {
    default: 'bg-tremox-primary',
    success: 'bg-tremox-success',
    warning: 'bg-tremox-warning',
    error: 'bg-tremox-error',
  };
  
  const sizeStyles = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3',
  };
  
  return (
    <div className={cn('w-full bg-tremox-bg-tertiary rounded-full overflow-hidden', className)} {...props}>
      <div
        className={cn(
          'transition-all duration-300 ease-out rounded-full',
          sizeStyles[size],
          variantStyles[variant]
        )}
        style={{ width: `${percentage}%` }}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      />
      {showLabel && (
        <div className="flex justify-between mt-1 text-xs text-tremox-text-muted">
          <span>0%</span>
          <span>{Math.round(percentage)}%</span>
          <span>{max}%</span>
        </div>
      )}
    </div>
  );
}