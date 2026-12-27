import { useEffect, useRef, useState, type FC } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/context.ts';
import type { ThemePreference } from '../../theme/themeStorage.ts';
import { useI18n } from '../../hooks/useI18n.ts';

export const ThemeSwitcher: FC = () => {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: t.nav.themeLight, icon: Sun },
    { value: 'dark', label: t.nav.themeDark, icon: Moon },
    { value: 'system', label: t.nav.themeSystem, icon: Monitor },
  ];

  const ActiveIcon = preference === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
  const activeLabel =
    options.find((o) => o.value === preference)?.label ?? t.nav.themeSystem;

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-nd-border bg-nd-surface hover:bg-nd-surface-hover text-nd-text transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-forest"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${t.nav.themeLabel}: ${activeLabel}`}
        data-testid="theme-switcher-btn"
      >
        <ActiveIcon className="w-3.5 h-3.5 text-nd-text-secondary shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline text-[11px]">{activeLabel}</span>
      </button>

      {open && (
        <div
          className="absolute end-0 mt-1.5 w-40 bg-nd-surface-elevated border border-nd-border rounded-lg shadow-lg py-1 z-50"
          role="menu"
          aria-label={t.nav.themeLabel}
          data-testid="theme-switcher-menu"
        >
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-nd-text-tertiary border-b border-nd-border">
            {t.nav.themeLabel}
          </div>
          {options.map((opt) => {
            const Icon = opt.icon;
            const isSelected = preference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                data-testid={`theme-option-${opt.value}`}
                onClick={() => {
                  setPreference(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-start px-3 py-2 text-xs flex items-center justify-between hover:bg-nd-surface-hover transition-colors cursor-pointer ${
                  isSelected
                    ? 'font-semibold text-nd-forest bg-nd-forest-subtle'
                    : 'text-nd-text'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{opt.label}</span>
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
