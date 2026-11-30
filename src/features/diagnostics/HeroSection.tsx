import { useState, type FC } from 'react';
import {
  ArrowRight,
  Activity,
  Shield,
  Wifi,
  Radio,
  Lock,
  Layers,
  Info,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Card } from '../../components/ui/Card.tsx';

export interface HeroSectionProps {
  onStartDiagnostics: () => void;
}

interface BrowserEnvironmentState {
  hasNetworkApi: boolean;
  effectiveType: string;
  downlinkEstimate: string;
  protocol: string;
}

function inspectBrowserEnvironment(heroT: {
  unavailableBrowser: string;
  unavailableEstimate: string;
  unavailableProtocol: string;
  cellularWifiClass: string;
  connectionClassNoType: string;
  downlinkEstimate: string;
  alpnNegotiated: string;
}): BrowserEnvironmentState {
  const result: BrowserEnvironmentState = {
    hasNetworkApi: false,
    effectiveType: heroT.unavailableBrowser,
    downlinkEstimate: heroT.unavailableEstimate,
    protocol: heroT.unavailableProtocol,
  };

  if (typeof window !== 'undefined') {
    const nav = navigator as unknown as {
      connection?: { effectiveType?: string; downlink?: number };
    };
    if (nav.connection) {
      result.hasNetworkApi = true;
      if (nav.connection.effectiveType) {
        result.effectiveType = heroT.cellularWifiClass.replace(
          '{type}',
          nav.connection.effectiveType.toUpperCase(),
        );
      } else {
        result.effectiveType = heroT.connectionClassNoType;
      }
      if (typeof nav.connection.downlink === 'number') {
        result.downlinkEstimate = heroT.downlinkEstimate.replace(
          '{downlink}',
          String(nav.connection.downlink),
        );
      }
    }

    if (typeof performance !== 'undefined') {
      const navEntries = performance.getEntriesByType('navigation');
      if (navEntries.length > 0) {
        const navTiming = navEntries[0] as PerformanceNavigationTiming;
        if (navTiming.nextHopProtocol) {
          result.protocol = heroT.alpnNegotiated.replace(
            '{protocol}',
            navTiming.nextHopProtocol.toUpperCase(),
          );
        }
      }
    }
  }

  return result;
}

export const HeroSection: FC<HeroSectionProps> = ({ onStartDiagnostics }) => {
  const { t } = useI18n();
  const env = inspectBrowserEnvironment(t.hero);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative pt-12 pb-10 md:pt-16 md:pb-14 border-b border-nd-border bg-nd-bg">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Product Value Proposition */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2">
              <Badge variant="neutral" size="sm">
                {t.hero.badge}
              </Badge>
            </div>

            <h1 className="font-heading font-bold text-3xl sm:text-4xl md:text-5xl text-nd-text tracking-tight leading-[1.12]">
              {t.hero.headline}
            </h1>

            <p className="text-base sm:text-lg text-nd-text-secondary leading-relaxed max-w-xl">
              {t.hero.description}
            </p>

            {/* Call to Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                variant="forest"
                size="lg"
                onClick={onStartDiagnostics}
              >
                <Activity className="w-4 h-4 text-white me-1.5" />
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4 ms-1.5 rtl:rotate-180" />
              </Button>

              <Button
                variant="secondary"
                size="lg"
                onClick={() => scrollToSection('network-monitor')}
              >
                <Radio className="w-4 h-4 text-nd-text-secondary me-1.5" />
                <span>{t.hero.secondaryCta}</span>
              </Button>
            </div>

            {/* Quick Micro-guarantees */}
            <div className="pt-3 flex flex-wrap items-center gap-5 text-xs text-nd-text-secondary">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-nd-text-tertiary" />
                <span>{t.hero.noSignup}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-nd-text-tertiary" />
                <span>{t.hero.deterministicMeasurement}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Local Browser Environment & Diagnostic Architecture */}
          <div className="lg:col-span-5">
            <Card
              variant="surface"
              className="p-6 rounded-lg border border-nd-border space-y-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-nd-border">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-nd-text-secondary" />
                  <span className="font-heading font-semibold text-sm text-nd-text">
                    {t.hero.envTitle}
                  </span>
                </div>
                <Badge variant="neutral" size="sm">
                  {t.hero.envBadge}
                </Badge>
              </div>

              {/* Status and Action */}
              <div className="p-3.5 rounded-md bg-nd-bg-secondary border border-nd-border space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-nd-text">
                    {t.hero.engineLabel}
                  </span>
                  <span className="font-mono text-[11px] text-nd-text-tertiary">
                    {t.hero.engineIdle}
                  </span>
                </div>
                <p className="text-xs text-nd-text-secondary leading-relaxed">
                  {t.hero.engineDesc}
                </p>
                <Button
                  variant="forest"
                  size="sm"
                  onClick={onStartDiagnostics}
                  className="w-full justify-center mt-1"
                >
                  <Activity className="w-3.5 h-3.5 me-1.5" />
                  <span>{t.hero.launchBtn}</span>
                </Button>
              </div>

              {/* Verified Browser Capabilities */}
              <div className="space-y-2 text-xs">
                <div className="flex flex-col gap-0.5 py-1.5 px-3 rounded bg-nd-bg-secondary border border-nd-border">
                  <div className="flex items-center justify-between text-nd-text-secondary">
                    <div className="flex items-center gap-1.5">
                      <Wifi className="w-3.5 h-3.5 text-nd-text-tertiary" />
                      <span>{t.hero.interfaceReporting}</span>
                    </div>
                    <span className="font-mono text-[10px] text-nd-text-tertiary">
                      {env.hasNetworkApi ? t.hero.chromiumApi : t.hero.guarded}
                    </span>
                  </div>
                  <span className="font-mono font-medium text-nd-text text-[11px] truncate">
                    {env.effectiveType}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 py-1.5 px-3 rounded bg-nd-bg-secondary border border-nd-border">
                  <div className="flex items-center justify-between text-nd-text-secondary">
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-nd-text-tertiary" />
                      <span>{t.hero.transportProtocol}</span>
                    </div>
                    <span className="font-mono text-[10px] text-nd-text-tertiary">
                      {t.hero.navigationApi}
                    </span>
                  </div>
                  <span className="font-mono font-medium text-nd-text text-[11px] truncate">
                    {env.protocol}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 px-3 rounded bg-nd-bg-secondary border border-nd-border">
                  <div className="flex items-center gap-1.5 text-nd-text-secondary">
                    <Shield className="w-3.5 h-3.5 text-nd-text-tertiary" />
                    <span>{t.hero.subnetIsolation}</span>
                  </div>
                  <span className="font-mono text-[11px] text-nd-online">
                    {t.hero.rfc1918Guarded}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Four Core Trust Pillars Bar */}
        <div className="mt-12 pt-8 border-t border-nd-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <h3 className="font-heading font-semibold text-sm text-nd-text">
              {t.hero.trustPillars.free}
            </h3>
            <p className="text-xs text-nd-text-secondary leading-relaxed">
              {t.hero.trustPillars.freeSub}
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-heading font-semibold text-sm text-nd-text">
              {t.hero.trustPillars.privacy}
            </h3>
            <p className="text-xs text-nd-text-secondary leading-relaxed">
              {t.hero.trustPillars.privacySub}
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-heading font-semibold text-sm text-nd-text">
              {t.hero.trustPillars.transparency}
            </h3>
            <p className="text-xs text-nd-text-secondary leading-relaxed">
              {t.hero.trustPillars.transparencySub}
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-heading font-semibold text-sm text-nd-text">
              {t.hero.trustPillars.independent}
            </h3>
            <p className="text-xs text-nd-text-secondary leading-relaxed">
              {t.hero.trustPillars.independentSub}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
