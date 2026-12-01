import { useEffect, type FC, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Card } from './Card.tsx';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export const Modal: FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  const { t } = useI18n();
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-nd-text/45 backdrop-blur-xs transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-headline"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg transition-transform duration-200 transform scale-100"
        onClick={(e) => e.stopPropagation()}
      >
        <Card variant="elevated" className="p-6 shadow-xl border-nd-border">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-nd-border">
            <h3 id="modal-headline" className="font-heading font-semibold text-lg text-nd-text">
              {title}
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary focus-visible:outline-2 focus-visible:outline-nd-forest cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div>{children}</div>
        </Card>
      </div>
    </div>
  );
};
