import React from 'react';
import { Coffee, ExternalLink, HeartHandshake, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n';
import { Card } from '../../../components/ui/Card';
import { DONATION_CONFIG } from '../config/donationConfig';
import { CryptoDonationPanel } from './CryptoDonationPanel';

export const SupportSection: React.FC = () => {
  const { t } = useI18n();
  const { externalProvider } = DONATION_CONFIG;

  return (
    <section
      id="support"
      aria-labelledby="support-heading"
      className="py-16 md:py-20 bg-nd-bg-secondary/45 border-t border-nd-border"
      data-testid="support-section"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-nd-forest/10 border border-nd-forest/20 text-nd-forest text-xs font-bold tracking-wider uppercase">
            <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.donations.badge}</span>
          </div>
          <h2
            id="support-heading"
            className="font-heading text-2xl sm:text-3xl font-bold text-nd-text-primary tracking-tight"
          >
            {t.donations.title}
          </h2>
          <p className="text-base text-nd-text-secondary leading-relaxed">
            {t.donations.subtitle}
          </p>
          <p className="inline-flex items-center gap-2 text-xs sm:text-sm text-nd-text-muted">
            <ShieldCheck className="w-4 h-4 text-nd-forest shrink-0" aria-hidden="true" />
            <span>{t.donations.privacyNote}</span>
          </p>
        </div>

        {/* Donation Options Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary USD External Provider: Buy Me a Coffee */}
          <Card
            variant="surface"
            className="lg:col-span-5 p-6 md:p-7 space-y-5"
            data-testid="fiat-donation-card"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-nd-text-muted">
                {t.donations.fiatHeading}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-nd-brass/15 text-nd-text-primary border border-nd-brass/35">
                {t.donations.fiatProviderBadge}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-nd-brass/15 border border-nd-brass/35 flex items-center justify-center text-nd-brass shrink-0">
                  <Coffee className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-nd-text-primary">
                  {t.donations.fiatTitle}
                </h3>
              </div>
              <p className="text-sm text-nd-text-secondary leading-relaxed">
                {t.donations.fiatDesc}
              </p>
            </div>

            {externalProvider.enabled ? (
              <div className="space-y-2.5 pt-1">
                <a
                  href={externalProvider.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="buymeacoffee-link"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md text-sm font-semibold bg-nd-brass text-nd-text-inverse hover:bg-nd-brass-hover transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-forest"
                >
                  <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.donations.fiatButton}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                <p className="text-xs text-nd-text-muted text-center">
                  {t.donations.fiatExternalHint}
                </p>
              </div>
            ) : (
              <p className="text-sm text-nd-text-muted p-3 rounded-md bg-nd-bg-secondary border border-nd-border">
                {t.donations.fiatUnavailable}
              </p>
            )}
          </Card>

          {/* Cryptocurrency Donation Panel */}
          <div className="lg:col-span-7">
            <CryptoDonationPanel />
          </div>
        </div>
      </div>
    </section>
  );
};

export default SupportSection;
