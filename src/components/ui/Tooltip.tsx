// ============================================
// TOOLTIP COMPONENT
// ============================================

import React, { useState, useRef } from 'react';
import { cn } from '../../utils';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
}

export function Tooltip({ content, children, position = 'top', delay = 200 }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  
  const show = () => {
    timeoutRef.current = setTimeout(() => setVisible(true), delay);
  };
  
  const hide = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setVisible(false);
  };
  
  const positionStyles = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };
  
  const arrowStyles = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-tremox-bg-tertiary',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-tremox-bg-tertiary',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-tremox-bg-tertiary',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-tremox-bg-tertiary',
  };
  
  const child = React.isValidElement(children) ? children as React.ReactElement : React.createElement('span', null, children);
  
  return (
    <div
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {React.cloneElement(child as React.ReactElement<any>, {
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
      })}
      {visible && (
        <div
          className={cn(
            'absolute z-50 px-3 py-2 text-xs font-medium text-tremox-text',
            'bg-tremox-bg-tertiary border border-tremox-border rounded-lg shadow-lg',
            'whitespace-nowrap animate-fade-in',
            positionStyles[position]
          )}
          role="tooltip"
        >
          {content}
          <div
            className={cn('absolute w-0 h-0 border-4 border-transparent', arrowStyles[position])}
          />
        </div>
      )}
    </div>
  );
}