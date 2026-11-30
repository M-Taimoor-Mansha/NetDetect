/**
 * NetDetect Phase Progress Bar Component
 * Phase 2 Stage 2.4
 */

import type { FC } from 'react';
import { useI18n } from '../../../hooks/useI18n.ts';
import type { DiagnosticRunnerState } from '../types/dashboard.ts';

export interface PhaseProgressBarProps {
  state: DiagnosticRunnerState;
  percent: number;
  label: string;
}

export const PhaseProgressBar: FC<PhaseProgressBarProps> = ({ state, percent, label }) => {
  const { t } = useI18n();
  const isRunning =
    state !== 'idle' &&
    state !== 'completed' &&
    state !== 'cancelled' &&
    state !== 'failed' &&
    state !== 'partially-completed';

  const isFailed = state === 'failed';
  const isCancelled = state === 'cancelled';
  const isCompleted = state === 'completed' || state === 'partially-completed';

  return (
    <div className="space-y-2 w-full" aria-live="polite">
      {/* Label and Status */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          {isRunning && (
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-nd-teal opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-nd-teal" />
            </span>
          )}
          <span className="font-medium text-nd-text font-sans truncate max-w-[280px] sm:max-w-md">
            {label}
          </span>
        </div>
        <span className="font-mono font-semibold text-nd-text-secondary shrink-0">
          {percent}%
        </span>
      </div>

      {/* Progress Bar Track */}
      <div
        className="w-full h-2 rounded-full bg-nd-border-subtle overflow-hidden relative"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t.diagnostics.progressAriaLabel}
      >
        <div
          className={`h-full transition-all duration-300 rounded-full ${
            isFailed
              ? 'bg-nd-offline'
              : isCancelled
              ? 'bg-nd-text-tertiary'
              : isCompleted
              ? 'bg-nd-teal'
              : 'bg-nd-teal'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

