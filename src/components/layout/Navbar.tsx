import { useState, useRef, useEffect, type FC } from 'react';
import { Globe, Menu, X, ArrowUpRight, Activity, AlertCircle } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Button } from '../ui/Button.tsx';
import type { LocaleMeta } from '../../i18n/types.ts';
import { toast } from 'sonner';

export interface NavbarProps {
  onOpenTestModal: () => void;
}

export const Navbar: FC<NavbarProps> = ({ onOpenTestModal }) => {
  const { t, locale, localeMeta, setLocale, availableLocales } = useI18n();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewNoticeDismissed, setPreviewNoticeDismissed] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  // Close language menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageChange = (loc: LocaleMeta) => {
    setLocale(loc.code);
    setLangMenuOpen(false);
    setPreviewNoticeDismissed(false);

    if (loc.status === 'preview') {
      toast.info(`${loc.name} (Translation Preview)`, {
        description:
          'This language is currently in translation preview. Some content may still appear in English.',
        duration: 4500,
      });
    } else {
      toast.success('Language set to English', {
        description: 'Complete verified primary dictionary active.',
        duration: 3000,
      });
    }
  };

  const navLinks = [
    { label: t.nav.diagnostics, href: '#diagnostics' },
    { label: t.nav.equipment, href: '#equipment' },
    { label: t.nav.myNetwork, href: '#network-monitor' },
    { label: t.nav.troubleshooting, href: '#troubleshooting' },
    { label: t.nav.equipmentFinder, href: '#equipment-finder' },
    { label: t.nav.privacy, href: '#privacy' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-nd-bg/95 border-b border-nd-border transition-colors">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <a
            href="#"
            className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-2 focus-visible:outline-nd-forest rounded"
            aria-label="NetDetect Homepage"
          >
            <div className="w-8 h-8 rounded-md bg-nd-forest flex items-center justify-center">
              <svg
                className="w-4.5 h-4.5 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M4.93 4.93a10 10 0 0 1 14.14 0" />
                <path d="M7.76 7.76a6 6 0 0 1 8.48 0" />
              </svg>
            </div>
            <span className="font-heading font-bold text-lg tracking-tight text-nd-text">
              NetDetect
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden min-[1260px]:flex items-center gap-0.5 min-w-0" aria-label="Main Navigation">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-2.5 xl:px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 text-nd-text-secondary hover:text-nd-text rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-nd-forest"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language Selector */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-nd-border bg-nd-surface hover:bg-nd-surface-hover text-nd-text transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-forest"
                aria-expanded={langMenuOpen}
                aria-haspopup="true"
                aria-label={t.nav.languageSelectLabel}
              >
                <Globe className="w-3.5 h-3.5 text-nd-text-secondary" />
                <span className="uppercase font-mono text-[11px]">{locale}</span>
              </button>

              {langMenuOpen && (
                <div
                  className="absolute end-0 mt-1.5 w-64 bg-nd-surface-elevated border border-nd-border rounded-lg shadow-lg py-1 z-50 max-h-96 overflow-y-auto"
                  role="menu"
                >
                  <div className="px-3 py-2 text-[11px] text-nd-text-tertiary border-b border-nd-border">
                    Interface Languages (10)
                  </div>
                  {availableLocales.map((loc) => {
                    const isActive = loc.code === locale;
                    const isPreview = loc.status === 'preview';
                    return (
                      <button
                        key={loc.code}
                        onClick={() => handleLanguageChange(loc)}
                        role="menuitem"
                        className={`w-full text-start px-3 py-2 text-xs flex items-center justify-between hover:bg-nd-surface-hover transition-colors cursor-pointer ${
                          isActive ? 'font-semibold text-nd-forest bg-nd-forest-subtle' : 'text-nd-text'
                        }`}
                      >
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <span>{loc.nativeName}</span>
                            {isPreview && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-nd-amber-subtle text-nd-amber border border-nd-amber/20">
                                Preview
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-nd-text-tertiary">
                            {loc.name} · {loc.region}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-nd-text-tertiary">
                          {loc.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* CTA */}
            <div className="hidden sm:block">
              <Button
                variant="forest"
                size="sm"
                onClick={onOpenTestModal}
                className="whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 me-1 shrink-0" />
                <span>{t.nav.testInternetBtn}</span>
              </Button>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="min-[1260px]:hidden p-2 rounded-md text-nd-text-secondary hover:bg-nd-surface hover:text-nd-text focus-visible:outline-2 focus-visible:outline-nd-forest cursor-pointer"
              aria-label={mobileMenuOpen ? t.nav.mobileMenuClose : t.nav.mobileMenuOpen}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="min-[1260px]:hidden border-t border-nd-border bg-nd-surface px-4 pt-2 pb-4 space-y-2">
            <nav className="flex flex-col space-y-0.5">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-md text-sm text-nd-text-secondary hover:bg-nd-surface-hover hover:text-nd-text transition-colors flex items-center justify-between"
                >
                  <span>{link.label}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-nd-text-tertiary rtl:rotate-90" />
                </a>
              ))}
            </nav>
            <div className="pt-2 border-t border-nd-border">
              <Button
                variant="forest"
                size="md"
                className="w-full justify-center"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenTestModal();
                }}
              >
                <Activity className="w-4 h-4 me-1.5" />
                <span>{t.nav.testInternetBtn}</span>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Translation Preview Bar */}
      {localeMeta.status === 'preview' && !previewNoticeDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="bg-nd-amber-subtle border-b border-nd-amber/20 text-nd-text text-xs py-2 px-4"
        >
          <div className="max-w-[1240px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-nd-amber shrink-0" />
              <span>
                <strong>{localeMeta.name}:</strong> This language is currently in translation preview.
                Some technical content may still appear in English until professional review is completed.
              </span>
            </div>
            <button
              onClick={() => setPreviewNoticeDismissed(true)}
              className="text-nd-text-secondary hover:text-nd-text cursor-pointer p-0.5 rounded"
              aria-label="Dismiss translation preview notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
