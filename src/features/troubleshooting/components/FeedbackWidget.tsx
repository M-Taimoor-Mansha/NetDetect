/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 5
 * FeedbackWidget Component
 *
 * Provides a local-only "Did this help?" user feedback interaction.
 *
 * Privacy & Security Guarantees:
 * - 100% Client-side: Stored solely in browser localStorage.
 * - Zero network transmission: No telemetry, no external API POST, no third-party tracking.
 * - Explicit disclosure: Informs user that data remains strictly on their machine.
 * - No PII collection: Does not accept or record IP addresses or credentials.
 */

import { useState, startTransition, useEffect, type FC } from 'react';
import { ThumbsUp, ThumbsDown, CheckCircle2, ShieldCheck, MessageSquare } from 'lucide-react';
import type { TroubleshootingProfileId } from '../types/troubleshooting.ts';
import { useI18n } from '../../../hooks/useI18n.ts';
import { cn } from '../../../lib/utils.ts';

export interface FeedbackWidgetProps {
  profileId: TroubleshootingProfileId;
  className?: string;
}

export interface StoredFeedback {
  rating: 'helped' | 'not-helped';
  comment?: string;
  timestamp: number;
}

const STORAGE_PREFIX = 'nd-feedback-';

function loadStoredFeedback(profileId: string): StoredFeedback | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${profileId}`);
    if (raw) {
      return JSON.parse(raw) as StoredFeedback;
    }
  } catch {
    // Ignore parse or storage errors
  }
  return null;
}

function persistFeedback(profileId: string, feedback: StoredFeedback): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${profileId}`, JSON.stringify(feedback));
  } catch {
    // Ignore storage quota or access errors
  }
}

function clearFeedback(profileId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${profileId}`);
  } catch {
    // Ignore storage errors
  }
}

export const FeedbackWidget: FC<FeedbackWidgetProps> = ({ profileId, className }) => {
  const { t } = useI18n();
  const [existing, setExisting] = useState<StoredFeedback | null>(() => loadStoredFeedback(profileId));
  const [rating, setRating] = useState<'helped' | 'not-helped' | null>(null);
  const [comment, setComment] = useState('');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(() => loadStoredFeedback(profileId) !== null);
  const [showCommentInput, setShowCommentInput] = useState(false);

  useEffect(() => {
    startTransition(() => {
      const stored = loadStoredFeedback(profileId);
      setExisting(stored);
      setIsSubmitted(stored !== null);
      setRating(null);
      setComment('');
      setShowCommentInput(false);
    });
  }, [profileId]);

  const handleSelectRating = (selected: 'helped' | 'not-helped') => {
    setRating(selected);
    setShowCommentInput(true);
  };

  const handleSave = () => {
    if (!rating) return;
    const entry: StoredFeedback = {
      rating,
      comment: comment.trim().slice(0, 200) || undefined,
      timestamp: Date.now(),
    };
    persistFeedback(profileId, entry);
    setExisting(entry);
    setIsSubmitted(true);
    setShowCommentInput(false);
  };

  const handleReset = () => {
    clearFeedback(profileId);
    setExisting(null);
    setRating(null);
    setComment('');
    setIsSubmitted(false);
    setShowCommentInput(false);
  };

  if (isSubmitted && existing) {
    return (
      <div
        className={cn(
          'p-3.5 rounded-lg border border-nd-border-subtle bg-nd-bg-secondary/40 text-xs flex items-center justify-between gap-3 flex-wrap',
          className,
        )}
        role="status"
        aria-live="polite"
        aria-label={t.troubleshooting.feedbackSavedAria}
      >
        <div className="flex items-center gap-2 text-nd-text">
          <CheckCircle2 className="w-4 h-4 text-nd-status-online shrink-0" aria-hidden="true" />
          <span>
            {t.troubleshooting.feedbackThankYou} ({existing.rating === 'helped' ? t.troubleshooting.feedbackYes : t.troubleshooting.feedbackNo}).
          </span>
          <span className="font-mono text-[10px] text-nd-text-tertiary flex items-center gap-1 ms-1">
            <ShieldCheck className="w-3 h-3 text-nd-teal inline" aria-hidden="true" />
            {t.troubleshooting.storedLocally}
          </span>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="text-[11px] text-nd-text-secondary hover:text-nd-teal underline cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-teal"
        >
          {t.troubleshooting.feedbackChangeBtn}
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'p-3.5 rounded-lg border border-nd-border-subtle bg-nd-bg-secondary/30 space-y-3',
        className,
      )}
      role="group"
      aria-label={t.troubleshooting.feedbackSectionAria}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-nd-teal shrink-0" aria-hidden="true" />
          <span className="font-heading font-semibold text-xs text-nd-text">
            {t.troubleshooting.feedbackTitle}
          </span>
        </div>

        {/* Thumbs up / down buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectRating('helped')}
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer',
              rating === 'helped'
                ? 'bg-nd-status-online-bg text-nd-status-online border-nd-status-online/50'
                : 'bg-nd-surface text-nd-text-secondary border-nd-border hover:text-nd-text hover:border-nd-teal',
            )}
            aria-pressed={rating === 'helped'}
            aria-label={`${t.troubleshooting.feedbackYes} - ${t.troubleshooting.feedbackTitle}`}
          >
            <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.troubleshooting.feedbackYes}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectRating('not-helped')}
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer',
              rating === 'not-helped'
                ? 'bg-nd-warn-bg text-nd-warn border-nd-warn/50'
                : 'bg-nd-surface text-nd-text-secondary border-nd-border hover:text-nd-text hover:border-nd-teal',
            )}
            aria-pressed={rating === 'not-helped'}
            aria-label={`${t.troubleshooting.feedbackNo} - ${t.troubleshooting.feedbackTitle}`}
          >
            <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.troubleshooting.feedbackNo}</span>
          </button>
        </div>
      </div>

      {/* Optional feedback text box on selection */}
      {showCommentInput && (
        <div className="space-y-2 pt-2 border-t border-nd-border-subtle animate-in fade-in duration-150">
          <label htmlFor={`feedback-comment-${profileId}`} className="block text-[11px] text-nd-text-secondary">
            {t.troubleshooting.feedbackPrompt}
          </label>
          <div className="flex items-center gap-2">
            <input
              id={`feedback-comment-${profileId}`}
              type="text"
              maxLength={200}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t.troubleshooting.feedbackPlaceholder}
              className="flex-1 text-xs border border-nd-border rounded-md px-3 py-1.5 bg-nd-surface text-nd-text focus:outline-2 focus:outline-nd-teal"
            />
            <button
              type="button"
              onClick={handleSave}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-nd-forest text-nd-forest-text hover:bg-nd-forest-hover transition-colors cursor-pointer shrink-0"
            >
              {t.troubleshooting.feedbackSaveBtn}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-nd-text-tertiary">
            <ShieldCheck className="w-3 h-3 text-nd-teal" aria-hidden="true" />
            <span>{t.troubleshooting.feedbackPrivacyNotice}</span>
          </div>
        </div>
      )}
    </div>
  );
};
