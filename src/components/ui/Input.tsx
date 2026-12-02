// ============================================
// COMPONENTES INPUT / TEXTAREA / SELECT
// ============================================

import React, { forwardRef, useId } from 'react';
import { cn } from '../../utils';

// ============================================
// LABEL
// ============================================

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  helpText?: string;
  error?: string;
}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ children, required, helpText, error, className, htmlFor, ...props }, ref) => {
    const id = useId();
    const forId = htmlFor || id;
    
    return (
      <div className="w-full">
        <label
          ref={ref}
          htmlFor={forId}
          className={cn(
            'block text-sm font-medium text-tremox-text-secondary mb-1.5',
            className
          )}
          {...props}
        >
          {children}
          {required && <span className="text-tremox-error ml-1" aria-hidden="true">*</span>}
        </label>
        {(helpText || error) && (
          <p
            id={`${forId}-help`}
            className={cn(
              'mt-1 text-xs',
              error ? 'text-tremox-error' : 'text-tremox-text-muted'
            )}
            role={error ? 'alert' : undefined}
          >
            {error || helpText}
          </p>
        )}
      </div>
    );
  }
);
Label.displayName = 'Label';

// ============================================
// INPUT
// ============================================

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helpText,
      error,
      required,
      leftIcon,
      rightIcon,
      leftElement,
      rightElement,
      className,
      id,
      type = 'text',
      disabled,
      readOnly,
      ...props
    },
    ref
  ) => {
    const inputId = useId();
    const finalId = id || inputId;
    const helpId = `${finalId}-help`;
    const errorId = `${finalId}-error`;
    const describedByParts: string[] = [];
    if (error) describedByParts.push(errorId);
    if (helpText) describedByParts.push(helpId);
    let describedBy: string | undefined;
    if (describedByParts.length > 0) {
      describedBy = describedByParts.join(' ');
    } else {
      describedBy = undefined;
    }
    
    return (
      <Label htmlFor={finalId} required={required} helpText={helpText && !error ? helpText : undefined} error={error}>
        <div className="relative">
          {(leftIcon || leftElement) && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-tremox-text-muted">
              {leftElement || leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={finalId}
            type={type}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={!!error}
            aria-describedby={describedBy || undefined}
            className={cn(
              'w-full bg-tremox-bg-secondary border border-tremox-border',
              'text-tremox-text placeholder-tremox-text-muted',
              'rounded-lg transition-colors duration-200',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:border-transparent',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'read-only:bg-tremox-bg-tertiary',
              leftElement || leftIcon ? 'pl-10' : 'px-4',
              rightElement || rightIcon ? 'pr-10' : 'px-4',
              'py-2.5 text-sm',
              error && 'border-tremox-error focus:ring-tremox-error',
              className
            )}
            {...props}
          />
          {(rightIcon || rightElement) && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-tremox-text-muted">
              {rightElement || rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-tremox-error" role="alert">
            {error}
          </p>
        )}
      </Label>
    );
  }
);
Input.displayName = 'Input';

// ============================================
// TEXTAREA
// ============================================

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  minRows?: number;
  maxRows?: number;
  showCharCount?: boolean;
  maxLength?: number;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helpText,
      error,
      required,
      minRows = 3,
      maxRows,
      showCharCount = false,
      maxLength,
      className,
      id,
      disabled,
      readOnly,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const textareaId = useId();
    const finalId = id || textareaId;
    const helpId = `${finalId}-help`;
    const errorId = `${finalId}-error`;
    const describedByParts: string[] = [];
    if (error) describedByParts.push(errorId);
    if (helpText) describedByParts.push(helpId);
    let describedBy: string | undefined;
    if (describedByParts.length > 0) {
      describedBy = describedByParts.join(' ');
    } else {
      describedBy = undefined;
    }
    
    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (maxLength && e.target.value.length > maxLength) return;
      onChange?.(e);
    };
    
    return (
      <Label htmlFor={finalId} required={required} helpText={helpText && !error ? helpText : undefined} error={error}>
        <div className="relative">
          <textarea
            ref={ref}
            id={finalId}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={!!error}
            aria-describedby={describedBy || undefined}
            rows={minRows}
            style={{ minHeight: `${minRows * 1.5}rem`, maxHeight: maxRows ? `${maxRows * 1.5}rem` : undefined }}
            maxLength={maxLength}
            value={value}
            onChange={handleChange}
            className={cn(
              'w-full bg-tremox-bg-secondary border border-tremox-border',
              'text-tremox-text placeholder-tremox-text-muted',
              'rounded-lg transition-colors duration-200 resize-y',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:border-transparent',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'read-only:bg-tremox-bg-tertiary',
              'px-4 py-3 text-sm font-mono',
              error && 'border-tremox-error focus:ring-tremox-error',
              className
            )}
            {...props}
          />
          {showCharCount && maxLength && (
            <div className="absolute bottom-2 right-2 text-xs text-tremox-text-muted pointer-events-none">
              {(typeof value === 'string' ? value.length : 0) || 0} / {maxLength}
            </div>
          )}
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-tremox-error" role="alert">
            {error}
          </p>
        )}
      </Label>
    );
  }
);
Textarea.displayName = 'Textarea';

// ============================================
// SELECT
// ============================================

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  multiple?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      helpText,
      error,
      required,
      options,
      placeholder,
      searchable = false,
      multiple = false,
      className,
      id,
      disabled,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const selectId = useId();
    const finalId = id || selectId;
    const helpId = `${finalId}-help`;
    const errorId = `${finalId}-error`;
    const describedByParts: string[] = [];
    if (error) describedByParts.push(errorId);
    if (helpText) describedByParts.push(helpId);
    let describedBy: string | undefined;
    if (describedByParts.length > 0) {
      describedBy = describedByParts.join(' ');
    } else {
      describedBy = undefined;
    }
    
    // Agrupar opções por group
    const groupedOptions = options.reduce((acc, opt) => {
      const group = opt.group || '__ungrouped__';
      if (!acc[group]) acc[group] = [];
      acc[group].push(opt);
      return acc;
    }, {} as Record<string, SelectOption[]>);
    
    return (
      <Label htmlFor={finalId} required={required} helpText={helpText && !error ? helpText : undefined} error={error}>
        <div className="relative">
          <select
            ref={ref}
            id={finalId}
            disabled={disabled}
            aria-invalid={!!error}
            aria-describedby={describedBy || undefined}
            multiple={multiple}
            value={value}
            onChange={onChange}
            className={cn(
              'w-full bg-tremox-bg-secondary border border-tremox-border',
              'text-tremox-text',
              'rounded-lg transition-colors duration-200 appearance-none',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:border-transparent',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'px-4 py-2.5 text-sm pr-10',
              error && 'border-tremox-error focus:ring-tremox-error',
              className
            )}
            {...props}
          >
            {placeholder && !multiple && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {Object.entries(groupedOptions).map(([group, opts]) => (
              group !== '__ungrouped__' ? (
                <optgroup key={group} label={group}>
                  {opts.map(opt => (
                    <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ) : (
                opts.map(opt => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              )
            ))}
          </select>
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-tremox-text-muted">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-tremox-error" role="alert">
            {error}
          </p>
        )}
      </Label>
    );
  }
);
Select.displayName = 'Select';

// ============================================
// CHECKBOX / RADIO / SWITCH
// ============================================

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
  indeterminate?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, indeterminate, className, id, disabled, ...props }, ref) => {
    const checkboxId = useId();
    const finalId = id || checkboxId;
    
    return (
      <div className="flex items-start gap-3">
        <div className="relative flex items-center justify-center mt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={finalId}
            disabled={disabled}
            aria-describedby={description ? `${finalId}-desc` : undefined}
            className={cn(
              'h-4 w-4 shrink-0 rounded-sm border-2',
              'bg-tremox-bg-secondary border-tremox-border text-tremox-primary',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:ring-offset-2 focus:ring-offset-tremox-bg',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'transition-colors duration-200',
              'hover:border-tremox-border-light',
              className
            )}
            {...props}
          />
          {indeterminate && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-1.5 h-1.5 bg-tremox-primary rounded" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <label htmlFor={finalId} className="text-sm font-medium text-tremox-text cursor-pointer select-none">
            {label}
          </label>
          {description && (
            <p id={`${finalId}-desc`} className="mt-0.5 text-xs text-tremox-text-muted">
              {description}
            </p>
          )}
        </div>
      </div>
    );
  }
);
Checkbox.displayName = 'Checkbox';

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
  groupName: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ label, description, groupName, className, id, disabled, value, ...props }, ref) => {
    const radioId = useId();
    const finalId = id || radioId;
    const name = `${groupName}-${radioId}`;
    
    return (
      <div className="flex items-start gap-3">
        <div className="relative flex items-center justify-center mt-0.5">
          <input
            ref={ref}
            type="radio"
            id={finalId}
            name={name}
            value={value}
            disabled={disabled}
            aria-describedby={description ? `${finalId}-desc` : undefined}
            className={cn(
              'h-4 w-4 shrink-0 border-2',
              'bg-tremox-bg-secondary border-tremox-border text-tremox-primary',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:ring-offset-2 focus:ring-offset-tremox-bg',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'transition-colors duration-200',
              'hover:border-tremox-border-light',
              className
            )}
            {...props}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={finalId} className="text-sm font-medium text-tremox-text cursor-pointer select-none">
            {label}
          </label>
          {description && (
            <p id={`${finalId}-desc`} className="mt-0.5 text-xs text-tremox-text-muted">
              {description}
            </p>
          )}
        </div>
      </div>
    );
  }
);
Radio.displayName = 'Radio';

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ label, description, size = 'md', className, id, disabled, ...props }, ref) => {
    const switchId = useId();
    const finalId = id || switchId;
    
    const sizeStyles = {
      sm: 'w-8 h-4.5',
      md: 'w-10 h-5.5',
      lg: 'w-12 h-6.5',
    };
    
    const thumbSize = {
      sm: 'w-3.5 h-3.5',
      md: 'w-4.5 h-4.5',
      lg: 'w-5.5 h-5.5',
    };
    
    return (
      <div className="flex items-start gap-3">
        <div className="relative flex items-center mt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={finalId}
            role="switch"
            disabled={disabled}
            aria-describedby={description ? `${finalId}-desc` : undefined}
            className={cn(
              'peer appearance-none',
              sizeStyles[size],
              'rounded-full bg-tremox-border border-2 border-tremox-border',
              'focus:outline-none focus:ring-2 focus:ring-tremox-primary focus:ring-offset-2 focus:ring-offset-tremox-bg',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'transition-all duration-200',
              'peer-checked:bg-tremox-primary peer-checked:border-tremox-primary',
              'peer-checked:after:translate-x-full',
              className
            )}
            {...props}
          />
          <span
            className={cn(
              'absolute left-0.5 top-1/2 -translate-y-1/2',
              thumbSize[size],
              'rounded-full bg-white shadow-lg',
              'transition-transform duration-200',
              'peer-checked:translate-x-full',
            )}
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={finalId} className="text-sm font-medium text-tremox-text cursor-pointer select-none">
            {label}
          </label>
          {description && (
            <p id={`${finalId}-desc`} className="mt-0.5 text-xs text-tremox-text-muted">
              {description}
            </p>
          )}
        </div>
      </div>
    );
  }
);
Switch.displayName = 'Switch';