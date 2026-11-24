import { type FC } from 'react';
import { cn } from '../../lib/utils.ts';

export interface StatusDotProps {
  status: 'online' | 'warn' | 'offline' | 'idle';
  className?: string;
  pulse?: boolean;
}

export const StatusDot: FC<StatusDotProps> = ({ status, className, pulse = false }) => {
  const colors = {
    online: 'bg-nd-online',
    warn: 'bg-nd-amber',
    offline: 'bg-nd-offline',
    idle: 'bg-nd-text-tertiary',
  };

  return (
    <span className={cn('relative inline-flex items-center justify-center w-2.5 h-2.5', className)}>
      {pulse && (
        <span
          className={cn(
            'absolute inline-flex w-full h-full rounded-full opacity-60 animate-ping',
            colors[status],
          )}
        />
      )}
      <span className={cn('relative inline-flex w-2 h-2 rounded-full', colors[status])} />
    </span>
  );
};
