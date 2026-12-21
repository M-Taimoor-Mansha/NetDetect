/**
 * NetDetect Diagnostics Dashboard Modal
 * Full responsive modal wrapper for interactive measurement runs
 * Phase 2 Stage 2.4
 */

import { useCallback, useLayoutEffect, useRef, useState, type FC, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n.ts';
import { DiagnosticsDashboard } from './DiagnosticsDashboard.tsx';
import type { FullDiagnosticReport } from '../types/dashboard.ts';

export interface DiagnosticsDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReportComplete?: (report: FullDiagnosticReport) => void;
  onRunStart?: () => void;
}

export const DiagnosticsDashboardModal: FC<DiagnosticsDashboardModalProps> = ({
  isOpen,
  onClose,
  onReportComplete,
  onRunStart,
}) => {
  const { t } = useI18n();
  /**
   * Track whether a measurement is in progress so we can block accidental
   * dismissal via Escape, backdrop click, or the ✕ button.
   */
  const [testBusy, setTestBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleRequestClose = useCallback(() => {
    if (testBusy) return; // Block close while test is running
    onClose();
  }, [testBusy, onClose]);

  const handleDialogKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleRequestClose();
      }
    },
    [handleRequestClose],
  );

  // Use useLayoutEffect so the Escape listener and focus transfer are attached
  // synchronously on commit before paint, preventing any post-mount race.
  useLayoutEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleRequestClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleRequestClose]);

  // Manage focus entry and restoration on open/close
  useLayoutEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    return () => {
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-nd-text/45 backdrop-blur-xs transition-opacity duration-200 overflow-y-auto outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-modal-title"
      onClick={handleRequestClose}
      onKeyDown={handleDialogKeyDown}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl bg-nd-bg border border-nd-border shadow-2xl relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Close Header Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-nd-surface border-b border-nd-border">
          <div className="flex items-center gap-2">
            <span className="font-heading font-bold text-nd-text text-base" id="diagnostics-modal-title">
              {t.diagnostics.modalTitle}
            </span>
            {testBusy && (
              <span className="text-xs font-mono text-nd-amber px-2 py-0.5 rounded bg-nd-amber/10 border border-nd-amber/30">
                {t.diagnostics.modalTestInProgress}
              </span>
            )}
          </div>

          <button
            onClick={handleRequestClose}
            disabled={testBusy}
            className="p-1.5 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-forest cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label={testBusy ? t.diagnostics.modalCannotCloseAria : t.diagnostics.modalCloseAria}
            title={testBusy ? t.diagnostics.modalCannotCloseTitle : undefined}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Inner Dashboard */}
        <div className="p-4 sm:p-6">
          <DiagnosticsDashboard
            onClose={handleRequestClose}
            isModalView={true}
            onReportComplete={onReportComplete}
            onRunStart={onRunStart}
            onBusyChange={setTestBusy}
          />
        </div>
      </div>
    </div>
  );
};

