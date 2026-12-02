// ============================================
// COMPONENTES CARD / PANEL / DIVIDER / SCROLL / AVATAR / BADGE / SKELETON / SPINNER / PROGRESS
// ============================================

import React, { forwardRef } from 'react';
import { cn } from '../../utils';

// ============================================
// CARD
// ============================================

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'outlined' | 'elevated' | 'glass';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hoverable?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ children, variant = 'default', padding = 'md', hoverable = false, className, style, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-tremox-bg-secondary border border-tremox-border',
      outlined: 'bg-transparent border border-tremox-border',
      elevated: 'bg-tremox-bg-secondary border border-tremox-border shadow-lg',
      glass: 'glass',
    };
    
    const paddingStyles = {
      none: '',
      sm: 'p-3',
      md: 'p-4',
      lg: 'p-6',
    };
    
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-xl transition-all duration-200',
          variantStyles[variant],
          paddingStyles[padding],
          hoverable && 'hover:border-tremox-border-light hover:shadow-md cursor-pointer',
          className
        )}
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Card.displayName = 'Card';

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('mb-4', className)} {...props}>
      {children}
    </div>
  )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ children, className, ...props }, ref) => (
    <h3 ref={ref} className={cn('text-lg font-semibold text-tremox-text', className)} {...props}>
      {children}
    </h3>
  )
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ children, className, ...props }, ref) => (
    <p ref={ref} className={cn('mt-1 text-sm text-tremox-text-secondary', className)} {...props}>
      {children}
    </p>
  )
);
CardDescription.displayName = 'CardDescription';

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('', className)} {...props}>
      {children}
    </div>
  )
);
CardContent.displayName = 'CardContent';

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-4 flex items-center gap-2', className)} {...props}>
      {children}
    </div>
  )
);
CardFooter.displayName = 'CardFooter';

// ============================================
// PANEL (para sidebar, áreas de conteúdo)
// ============================================

interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'sidebar' | 'floating';
}

export const Panel = forwardRef<HTMLDivElement, PanelProps>(
  ({ children, variant = 'default', className, style, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-tremox-bg border-r border-tremox-border',
      sidebar: 'bg-tremox-bg border-r border-tremox-border flex flex-col',
      floating: 'bg-tremox-bg-secondary border border-tremox-border shadow-xl',
    };
    
    return (
      <div
        ref={ref}
        className={cn(variantStyles[variant], className)}
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Panel.displayName = 'Panel';

export const PanelHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('px-4 py-3 border-b border-tremox-border', className)} {...props}>
      {children}
    </div>
  )
);
PanelHeader.displayName = 'PanelHeader';

export const PanelContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('flex-1 overflow-auto p-4', className)} {...props}>
      {children}
    </div>
  )
);
PanelContent.displayName = 'PanelContent';

export const PanelFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('px-4 py-3 border-t border-tremox-border', className)} {...props}>
      {children}
    </div>
  )
);
PanelFooter.displayName = 'PanelFooter';

// ============================================
// DIVIDER
// ============================================

interface DividerProps extends React.HTMLAttributes<HTMLHRElement> {
  orientation?: 'horizontal' | 'vertical';
  label?: string;
}

export const Divider = forwardRef<HTMLHRElement, DividerProps>(
  ({ orientation = 'horizontal', label, className, ...props }, ref) => {
    if (orientation === 'vertical') {
      return (
        <hr
          ref={ref}
          role="separator"
          aria-orientation="vertical"
          className={cn('h-full w-px bg-tremox-border', className)}
          {...props}
        />
      );
    }
    
    if (label) {
      return (
        <div className={cn('flex items-center gap-4', className)} {...props}>
          <hr className="flex-1 h-px bg-tremox-border border-0" />
          <span className="text-xs font-medium text-tremox-text-muted px-2 whitespace-nowrap">
            {label}
          </span>
          <hr className="flex-1 h-px bg-tremox-border border-0" />
        </div>
      );
    }
    
    return (
      <hr
        ref={ref}
        role="separator"
        aria-orientation="horizontal"
        className={cn('h-px bg-tremox-border border-0', className)}
        {...props}
      />
    );
  }
);
Divider.displayName = 'Divider';

// ============================================
// SCROLL AREA
// ============================================

interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  scrollbarStyle?: 'default' | 'thin' | 'hidden';
}

export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ children, scrollbarStyle = 'default', className, style, ...props }, ref) => {
    const scrollbarStyles = {
      default: '',
      thin: 'scrollbar-thin',
      hidden: 'scrollbar-hide',
    };
    
    return (
      <div
        ref={ref}
        className={cn('overflow-auto', scrollbarStyles[scrollbarStyle], className)}
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  }
);
ScrollArea.displayName = 'ScrollArea';

// ============================================
// AVATAR
// ============================================

interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'square';
  status?: 'online' | 'offline' | 'busy' | 'away';
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ src, alt, name, size = 'md', shape = 'circle', status, className, ...props }, ref) => {
    const sizeStyles = {
      xs: 'w-6 h-6 text-xs',
      sm: 'w-8 h-8 text-sm',
      md: 'w-10 h-10 text-base',
      lg: 'w-12 h-12 text-lg',
      xl: 'w-16 h-16 text-xl',
    };
    
    const statusSize = {
      xs: 'w-1.5 h-1.5',
      sm: 'w-2 h-2',
      md: 'w-2.5 h-2.5',
      lg: 'w-3 h-3',
      xl: 'w-4 h-4',
    };
    
    const statusColors = {
      online: 'bg-tremox-success',
      offline: 'bg-tremox-text-muted',
      busy: 'bg-tremox-error',
      away: 'bg-tremox-warning',
    };
    
    const getColorFromName = (name: string) => {
      const colors = [
        'bg-tremox-primary',
        'bg-tremox-accent',
        'bg-tremox-success',
        'bg-tremox-warning',
        'bg-tremox-error',
        'bg-pink-500',
        'bg-cyan-500',
        'bg-orange-500',
      ];
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      return colors[Math.abs(hash) % colors.length];
    };
    
    return (
      <div ref={ref} className={cn('relative inline-flex shrink-0', className)} {...props}>
        {src ? (
          <img
            src={src}
            alt={alt || name || 'Avatar'}
            className={cn(
              'object-cover',
              sizeStyles[size],
              shape === 'circle' ? 'rounded-full' : 'rounded-lg'
            )}
          />
        ) : (
          <div
            className={cn(
              'flex items-center justify-center font-medium text-white select-none',
              sizeStyles[size],
              shape === 'circle' ? 'rounded-full' : 'rounded-lg',
              getColorFromName(name || 'User')
            )}
          >
            {name
              ? name
                  .split(' ')
                  .map(n => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)
              : '?'}
          </div>
        )}
        {status && (
          <span
            className={cn(
              'absolute bottom-0 right-0 border-2 border-tremox-bg rounded-full',
              statusSize[size],
              statusColors[status]
            )}
            aria-label={status}
          />
        )}
      </div>
    );
  }
);
Avatar.displayName = 'Avatar';

// ============================================
// BADGE
// ============================================

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
  dotColor?: string;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ children, variant = 'default', size = 'md', dot, dotColor, className, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-tremox-bg-tertiary text-tremox-text-secondary border border-tremox-border',
      primary: 'bg-tremox-primary-light text-tremox-primary border border-tremox-primary/30',
      success: 'bg-green-500/10 text-tremox-success border border-tremox-success/30',
      warning: 'bg-yellow-500/10 text-tremox-warning border border-tremox-warning/30',
      error: 'bg-red-500/10 text-tremox-error border border-tremox-error/30',
      outline: 'bg-transparent text-tremox-text-secondary border border-tremox-border',
    };
    
    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
      lg: 'px-3 py-1.5 text-base',
    };
    
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 font-medium rounded-full',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className="rounded-full"
            style={{ width: 6, height: 6, backgroundColor: dotColor || 'currentColor' }}
          />
        )}
        {children}
      </span>
    );
  }
);
Badge.displayName = 'Badge';

// ============================================
// SKELETON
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

// ============================================
// SPINNER
// ============================================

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

// ============================================
// RE-EXPORTS (para compatibilidade)
// ============================================

export { Tabs, TabPanel } from './Tabs';
export { Modal, ConfirmModal, Drawer, Toast, ToastContainer, Dropdown, type DropdownItem } from './Modal';
export { Tooltip } from './Tooltip';