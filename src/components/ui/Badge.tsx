import { type FC, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/utils.ts';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'teal' | 'amber' | 'online' | 'neutral' | 'dark' | 'outline';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export const Badge: FC<BadgeProps> = ({
  className,
  variant = 'teal',
  size = 'md',
  children,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center font-medium rounded-md transition-colors';

  const variants = {
    teal: 'bg-nd-teal/12 text-[#8C5E18] border border-nd-teal/30',
    amber: 'bg-nd-amber/12 text-[#9A5200] border border-nd-amber/30',
    online: 'bg-nd-online-bg text-nd-online border border-nd-online/30',
    neutral: 'bg-nd-surface-stone text-nd-text-secondary border border-nd-border',
    dark: 'bg-nd-surface-dark text-nd-text-light-dark border border-nd-surface-dark',
    outline: 'bg-transparent text-nd-text-secondary border border-nd-border',
  };

  const sizes = {
    sm: 'text-[10px] px-1.5 py-0.5 gap-1',
    md: 'text-[11px] px-2 py-0.5 gap-1.5',
  };

  return (
    <span className={cn(baseStyles, variants[variant], sizes[size], className)} {...props}>
      {children}
    </span>
  );
};
