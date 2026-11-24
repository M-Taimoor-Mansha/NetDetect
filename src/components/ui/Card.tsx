import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/utils.ts';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'surface' | 'secondary' | 'dark' | 'elevated' | 'stone';
  children: ReactNode;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'surface', children, ...props }, ref) => {
    const variants = {
      surface: 'bg-nd-surface border border-nd-border text-nd-text shadow-xs',
      secondary: 'bg-nd-bg-secondary border border-nd-border text-nd-text',
      stone: 'bg-nd-surface-stone border border-nd-border/80 text-nd-text',
      dark: 'bg-nd-surface-dark border border-nd-surface-dark text-nd-text-light-dark',
      elevated: 'bg-nd-surface-elevated border border-nd-border shadow-md text-nd-text',
    };

    return (
      <div
        ref={ref}
        className={cn('rounded-lg transition-colors duration-150', variants[variant], className)}
        {...props}
      >
        {children}
      </div>
    );
  },
);

Card.displayName = 'Card';
