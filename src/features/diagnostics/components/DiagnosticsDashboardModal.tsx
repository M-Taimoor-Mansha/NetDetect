/**
 * NetDetect Diagnostics Dashboard Modal
 * Full responsive modal wrapper for interactive measurement runs
 * Phase 2 Stage 2.4
 */

import { useEffect, type FC } from 'react';
import { X } from 'lucide-react';
import { DiagnosticsDashboard } from './DiagnosticsDashboard.tsx';
import type { FullDiagnosticReport } from '../types/dashboard.ts';

export interface DiagnosticsDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReportComplete?: (report: FullDiagnosticReport) => void;
}

export const DiagnosticsDashboardModal: FC<DiagnosticsDashboardModalProps> = ({
  isOpen,
  onClose,
  onReportComplete,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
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
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-nd-text/45 backdrop-blur-xs transition-opacity duration-200 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl bg-nd-bg border border-nd-border shadow-2xl relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Close Header Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-nd-surface border-b border-nd-border">
          <div className="flex items-center gap-2">
            <span className="font-heading font-bold text-nd-text text-base" id="diagnostics-modal-title">
              NetDetect Live Diagnostics
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-forest cursor-pointer"
            aria-label="Close diagnostics modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Inner Dashboard */}
        <div className="p-4 sm:p-6">
          <DiagnosticsDashboard
            onClose={onClose}
            isModalView={true}
            onReportComplete={onReportComplete}
          />
        </div>
      </div>
    </div>
  );
};

