import { type FC } from 'react';
import { ArrowUp, ShieldCheck, HeartHandshake } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';

export const Footer: FC = () => {
  const { t } = useI18n();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full bg-nd-footer-bg border-t border-nd-footer-border text-nd-footer-text transition-colors">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Top Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-nd-footer-border">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-nd-forest flex items-center justify-center text-white shadow-xs border border-nd-forest-border">
                <svg
                  className="w-4 h-4 text-white"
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
              <span className="font-heading font-bold text-lg tracking-tight text-nd-footer-text">
                Net<span className="text-nd-teal">Detect</span>
              </span>
            </div>
            <p className="text-xs text-nd-footer-muted leading-relaxed">
              {t.footer.brandTagline}
            </p>
            <p className="text-xs text-[#7A9687] leading-relaxed max-w-sm">
              {t.footer.brandDesc}
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-[#7A9687]">
              <ShieldCheck className="w-3.5 h-3.5 text-nd-online" />
              <span>{t.footer.noTrackingNotice}</span>
            </div>
          </div>

          {/* Product Areas Column */}
          <div className="space-y-3">
            <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-nd-footer-text">
              {t.footer.colProducts}
            </h4>
            <ul className="space-y-2 text-sm text-nd-footer-muted">
              <li>
                <a href="#diagnostics" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkDiagnostics}
                </a>
              </li>
              <li>
                <a href="#equipment" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkEquipment}
                </a>
              </li>
              <li>
                <a href="#network-monitor" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkMonitor}
                </a>
              </li>
              <li>
                <a href="#troubleshooting" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkTroubleshooting}
                </a>
              </li>
              <li>
                <a href="#equipment-finder" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkFinder}
                </a>
              </li>
            </ul>
          </div>

          {/* Trust & Methodology Column */}
          <div className="space-y-3">
            <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-nd-footer-text">
              {t.footer.colCompany}
            </h4>
            <ul className="space-y-2 text-sm text-nd-footer-muted">
              <li>
                <a href="#privacy" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkAbout}
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkMethodology}
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkPrivacy}
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkSecurity}
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkFaq}
                </a>
              </li>
              <li>
                <a href="#support" className="hover:text-nd-teal transition-colors">
                  {t.footer.linkSupport}
                </a>
              </li>
            </ul>
          </div>

          {/* Ethics & Voluntary Support */}
          <div className="space-y-3">
            <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-nd-footer-text">
              {t.footer.transparencyHeading}
            </h4>
            <div className="p-3 rounded-md bg-[#122E22] border border-[#1A3B2E] text-xs text-nd-footer-muted leading-relaxed space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-nd-footer-text">
                <HeartHandshake className="w-4 h-4 text-nd-teal" />
                <span>{t.footer.zeroPayToWin}</span>
              </div>
              <p className="text-[#8FA89C]">
                {t.footer.fundingDesc}
              </p>
            </div>
          </div>
        </div>

        {/* Affiliate Disclosure Notice */}
        <div className="py-6 border-b border-nd-footer-border">
          <p className="text-xs text-nd-footer-muted leading-relaxed max-w-4xl">
            {t.footer.affiliateDisclosure}
          </p>
        </div>

        {/* Bottom Bar: Copyright & Back to Top */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7A9687]">
          <p>{t.footer.copyright}</p>
          <button
            onClick={scrollToTop}
            className="flex items-center gap-1.5 text-xs font-medium text-nd-footer-muted hover:text-nd-teal transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-teal p-1 rounded"
            aria-label={t.footer.backToTop}
          >
            <span>{t.footer.backToTop}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
