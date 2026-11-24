import { type FC } from 'react';
import { ShieldCheck, UserX, Cpu, EyeOff, FileText } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';

export const PrivacyAndTrustSection: FC = () => {
  const { t } = useI18n();

  const trustCards = [
    {
      icon: <UserX className="w-5 h-5 text-nd-teal" />,
      title: t.trust.pillar1Title,
      description: t.trust.pillar1Desc,
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-nd-amber" />,
      title: t.trust.pillar2Title,
      description: t.trust.pillar2Desc,
    },
    {
      icon: <EyeOff className="w-5 h-5 text-nd-teal" />,
      title: t.trust.pillar3Title,
      description: t.trust.pillar3Desc,
    },
    {
      icon: <Cpu className="w-5 h-5 text-nd-teal" />,
      title: t.trust.pillar4Title,
      description: t.trust.pillar4Desc,
    },
  ];

  return (
    <section id="privacy" className="py-12 md:py-16 border-b border-nd-border bg-nd-bg">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header Block */}
        <div className="max-w-2xl space-y-2">
          <Badge variant="neutral" size="sm">
            PRIVACY ARCHITECTURE
          </Badge>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-nd-text tracking-tight">
            {t.trust.title}
          </h2>
          <p className="text-sm sm:text-base text-nd-text-secondary leading-relaxed">
            {t.trust.subtitle}
          </p>
        </div>

        {/* 4 Trust Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
          {trustCards.map((card, idx) => (
            <Card
              key={idx}
              variant="surface"
              className="p-6 border-nd-border hover:border-nd-border-dark transition-colors space-y-3"
            >
              <div className="p-2.5 w-fit rounded-md bg-nd-bg-secondary border border-nd-border">
                {card.icon}
              </div>
              <h3 className="font-heading font-bold text-lg text-nd-text">
                {card.title}
              </h3>
              <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
                {card.description}
              </p>
            </Card>
          ))}
        </div>

        {/* Technical Browser Sandbox Transparency Statement & Environment Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 p-6 rounded-lg bg-nd-surface border border-nd-border space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-nd-forest" />
              <h3 className="font-heading font-bold text-base text-nd-text">
                The NetDetect Browser Sandbox Transparency Statement
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
              Many commercial speed test sites deploy covert fingerprinting scripts or make misleading claims that they can diagnose local Wi-Fi router issues from pure web traffic. NetDetect refuses this deceptive practice:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3 rounded bg-nd-bg-secondary border border-nd-border space-y-1">
                <span className="font-semibold text-nd-text block">1. RFC 1918 Isolation</span>
                <p className="text-nd-text-tertiary">
                  Web browsers cannot bypass SOP (Same-Origin Policy) to scan private subnets without explicit user action.
                </p>
              </div>
              <div className="p-3 rounded bg-nd-bg-secondary border border-nd-border space-y-1">
                <span className="font-semibold text-nd-text block">2. No Ad-Tech Tracking</span>
                <p className="text-nd-text-tertiary">
                  We do not sell IP logs, network ISP headers, or diagnostic payloads to data brokers or surveillance networks.
                </p>
              </div>
              <div className="p-3 rounded bg-nd-bg-secondary border border-nd-border space-y-1">
                <span className="font-semibold text-nd-text block">3. User Authorization</span>
                <p className="text-nd-text-tertiary">
                  Router inspection relies strictly on open API keys or local companion utilities controlled by you.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative group overflow-hidden rounded-lg border border-nd-border bg-nd-surface">
            <img
              src="/images/home-workspace.jpg"
              alt="Home workstation environment with laptop, monitor, and wireless workspace"
              width={600}
              height={400}
              loading="lazy"
              decoding="async"
              className="w-full h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-4 text-white">
              <p className="font-heading font-semibold text-xs tracking-wide">
                Engineered for Real-World Workspaces
              </p>
              <p className="text-[11px] text-white/80">
                Transparent internet diagnostics that protect personal privacy inside your home network.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
