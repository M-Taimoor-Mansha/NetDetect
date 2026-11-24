import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/utils.ts';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'forest' | 'teal' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, disabled, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nd-forest disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none select-none';

    const variants = {
      primary:
        'bg-nd-forest text-white hover:bg-nd-forest-hover active:bg-[#122E22] shadow-xs',
      forest:
        'bg-nd-forest text-white hover:bg-nd-forest-hover active:bg-[#122E22] shadow-xs',
      teal:
        'bg-nd-teal text-white font-semibold hover:bg-nd-teal-hover active:bg-[#8F6423] shadow-xs',
      secondary:
        'bg-white text-nd-text border border-nd-border hover:bg-nd-surface-hover hover:border-nd-border-dark shadow-xs',
      outline:
        'border border-nd-border text-nd-text-secondary hover:bg-white hover:text-nd-text hover:border-nd-border-dark',
      ghost:
        'text-nd-text-secondary hover:bg-nd-bg-secondary hover:text-nd-text',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-md',
      md: 'text-sm px-4 py-2 gap-2',
      lg: 'text-sm px-5 py-2.5 gap-2',
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
