import { type FC } from 'react';
import {
  Gauge,
  Cpu,
  Network,
  Wrench,
  Search,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';

export const ProductExplorationSection: FC = () => {
  const { t } = useI18n();

  return (
    <section id="features" className="py-12 md:py-16 border-b border-nd-border bg-nd-bg">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="max-w-2xl space-y-2">
          <Badge variant="neutral" size="sm">
            {t.areas.sectionBadge}
          </Badge>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-nd-text tracking-tight">
            {t.areas.sectionTitle}
          </h2>
          <p className="text-sm sm:text-base text-nd-text-secondary leading-relaxed">
            {t.areas.sectionSubtitle}
          </p>
        </div>

        {/* Distinctive Asymmetrical Architecture Layout */}
        <div className="space-y-6">
          {/* Top Row: Area 1 (Featured Wide Card) */}
          <div id="diagnostics-info">
            <Card
              variant="surface"
              className="p-6 md:p-8 border-nd-border hover:border-nd-border-dark transition-colors rounded-lg bg-nd-surface"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold text-nd-forest uppercase tracking-wider">
                      {t.areas.diagnostics.tag}
                    </span>
                    <Badge variant="neutral" size="sm">
                      {t.areas.diagnostics.badge}
                    </Badge>
                  </div>
                  <h3 className="font-heading font-bold text-xl sm:text-2xl text-nd-text">
                    {t.areas.diagnostics.title}
                  </h3>
                  <p className="text-sm text-nd-text-secondary leading-relaxed">
                    {t.areas.diagnostics.desc}
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {t.areas.diagnostics.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-nd-text">
                        <CheckCircle2 className="w-3.5 h-3.5 text-nd-online mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Optical edge nodes context photo */}
                  <div className="pt-2">
                    <div className="relative overflow-hidden rounded-md border border-nd-border">
                      <img
                        src="/images/server-gateway.jpg"
                        alt="Datacenter server racks and edge network gateway hardware"
                        width={600}
                        height={160}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-24 object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end justify-between px-3 py-1.5 text-[10px] text-white">
                        <span>Direct UDP & Edge Measurement Nodes</span>
                        <span className="text-white/75 font-mono">Real-Time Probing</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Technical Metric Visualizer Specimen - Clearly Labeled */}
                <div className="lg:col-span-5 bg-nd-bg-secondary p-5 rounded-md border border-nd-border space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2.5 border-b border-nd-border text-[11px] text-nd-text-tertiary">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Gauge className="w-3.5 h-3.5 text-nd-forest" />
                      Stream Telemetry
                    </span>
                    <Badge variant="neutral" size="sm">
                      SPECIMEN PREVIEW
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded bg-nd-surface border border-nd-border">
                      <div className="text-[10px] text-nd-text-tertiary uppercase font-medium">
                        Sample Bufferbloat Grade
                      </div>
                      <div className="text-lg font-bold text-nd-online mt-0.5 font-mono">A+ Grade</div>
                      <div className="text-[10px] text-nd-text-tertiary mt-0.5 font-mono">
                        Sample: +4ms delta
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-nd-surface border border-nd-border">
                      <div className="text-[10px] text-nd-text-tertiary uppercase font-medium">
                        Sample Gaming RTT
                      </div>
                      <div className="text-lg font-bold text-nd-online mt-0.5 font-mono">12 ms</div>
                      <div className="text-[10px] text-nd-text-tertiary mt-0.5 font-mono">
                        Sample: 0% loss
                      </div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-nd-surface border border-nd-border text-[11px] leading-relaxed text-nd-text-tertiary">
                    <span className="text-nd-text-secondary font-semibold">Visual Preview:</span> Measurements
                    above are illustrative model data demonstrating the diagnostics interface.
                    No active throughput test is run without user initiation.
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Middle Row: Area 2 (Equipment Inspector) & Area 3 (My Network Monitor) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Area 2: Equipment Inspector */}
            <div id="equipment-info">
              <Card
                variant="surface"
                className="h-full p-6 md:p-7 border-nd-border hover:border-nd-border-dark transition-colors flex flex-col justify-between space-y-5 rounded-lg"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-nd-forest uppercase tracking-wider">
                      {t.areas.equipment.tag}
                    </span>
                    <Badge variant="neutral" size="sm">
                      {t.areas.equipment.badge}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-md bg-nd-bg-secondary border border-nd-border text-nd-forest">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading font-bold text-lg sm:text-xl text-nd-text">
                      {t.areas.equipment.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
                    {t.areas.equipment.desc}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {t.areas.equipment.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-nd-text">
                        <CheckCircle2 className="w-3.5 h-3.5 text-nd-online mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Physical hardware & cabling photo */}
                  <div className="pt-1">
                    <div className="relative overflow-hidden rounded-md border border-nd-border">
                      <img
                        src="/images/network-hardware.jpg"
                        alt="Server rack patch panel with Cat6 Ethernet cables and switch status LEDs"
                        width={600}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-24 object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end justify-between px-3 py-1.5 text-[10px] text-white">
                        <span>Physical Cabling & Port Auditing</span>
                        <span className="text-white/75 font-mono">Gigabit / Multi-Gig</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-nd-border flex items-center justify-between text-xs text-nd-text-secondary">
                  <span>Over 1,200 Router & AP Profiles</span>
                  <a
                    href="#equipment"
                    className="text-nd-forest hover:underline flex items-center gap-1 font-medium"
                  >
                    Catalog Specs <ArrowRight className="w-3 h-3 ms-0.5 rtl:rotate-180" />
                  </a>
                </div>
              </Card>
            </div>

            {/* Area 3: My Network Monitor */}
            <div id="network-monitor-info">
              <Card
                variant="surface"
                className="h-full p-6 md:p-7 border-nd-border hover:border-nd-border-dark transition-colors flex flex-col justify-between space-y-5 rounded-lg"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-nd-forest uppercase tracking-wider">
                      {t.areas.networkMonitor.tag}
                    </span>
                    <Badge variant="amber" size="sm">
                      {t.areas.networkMonitor.badge}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-md bg-nd-bg-secondary border border-nd-border text-nd-amber">
                      <Network className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading font-bold text-lg sm:text-xl text-nd-text">
                      {t.areas.networkMonitor.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
                    {t.areas.networkMonitor.desc}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {t.areas.networkMonitor.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-nd-text">
                        <CheckCircle2 className="w-3.5 h-3.5 text-nd-online mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-md bg-nd-bg-secondary border border-nd-border text-xs text-nd-text-secondary flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-nd-amber shrink-0 mt-0.5" />
                  <span>
                    Privacy note: Browser sandbox cannot view other devices without an authorized desktop companion. See preview below.
                  </span>
                </div>
              </Card>
            </div>
          </div>

          {/* Bottom Row: Area 4 (Troubleshooting) & Area 5 (Smart Equipment Finder) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Area 4: Troubleshooting and Optimization */}
            <div id="troubleshooting-info">
              <Card
                variant="surface"
                className="h-full p-6 md:p-7 border-nd-border hover:border-nd-border-dark transition-colors flex flex-col justify-between space-y-5 rounded-lg"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-nd-forest uppercase tracking-wider">
                      {t.areas.troubleshooting.tag}
                    </span>
                    <Badge variant="neutral" size="sm">
                      {t.areas.troubleshooting.badge}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-md bg-nd-bg-secondary border border-nd-border text-nd-forest">
                      <Wrench className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading font-bold text-lg sm:text-xl text-nd-text">
                      {t.areas.troubleshooting.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
                    {t.areas.troubleshooting.desc}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {t.areas.troubleshooting.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-nd-text">
                        <CheckCircle2 className="w-3.5 h-3.5 text-nd-online mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-nd-border flex items-center justify-between text-xs text-nd-text-secondary">
                  <span>RF Physics & Channel Math</span>
                  <a
                    href="#faq"
                    className="text-nd-forest hover:underline flex items-center gap-1 font-medium"
                  >
                    Read FAQ <ArrowRight className="w-3 h-3 ms-0.5 rtl:rotate-180" />
                  </a>
                </div>
              </Card>
            </div>

            {/* Area 5: Smart Equipment Finder */}
            <div id="equipment-finder">
              <Card
                variant="surface"
                className="h-full p-6 md:p-7 border-nd-border hover:border-nd-border-dark transition-colors flex flex-col justify-between space-y-5 rounded-lg"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-nd-forest uppercase tracking-wider">
                      {t.areas.equipmentFinder.tag}
                    </span>
                    <Badge variant="neutral" size="sm">
                      {t.areas.equipmentFinder.badge}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-md bg-nd-bg-secondary border border-nd-border text-nd-amber">
                      <Search className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading font-bold text-lg sm:text-xl text-nd-text">
                      {t.areas.equipmentFinder.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
                    {t.areas.equipmentFinder.desc}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {t.areas.equipmentFinder.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-nd-text">
                        <CheckCircle2 className="w-3.5 h-3.5 text-nd-online mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-nd-border flex items-center justify-between text-xs text-nd-text-secondary">
                  <span>Disclosed Affiliate Model</span>
                  <span className="text-nd-forest font-medium">Unbiased Ratings</span>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
