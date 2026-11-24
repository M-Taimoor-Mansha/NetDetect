import { type FC } from 'react';
import { Router, Network, Wifi, Server, Radio, Laptop, Gamepad2, Tv, Building, Home, Building2, Store } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { EquipmentCategory } from '../../types/equipment.ts';
import { cn } from '../../../../lib/utils.ts';

export interface Step1Values {
  preferredCategory?: EquipmentCategory;
  connectionMode?: 'wired' | 'wifi' | 'mixed';
  workload?: 'general' | 'remote-work' | 'gaming' | 'streaming-media' | 'high-throughput-lan';
  deploymentScale?: 'apartment' | 'medium-home' | 'large-multi-story' | 'small-office';
}

export interface Step1NetworkSetupProps {
  values: Step1Values;
  onChange: (updates: Partial<Step1Values>) => void;
  error?: string;
}

export const Step1NetworkSetup: FC<Step1NetworkSetupProps> = ({
  values,
  onChange,
  error,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  const categories: Array<{
    id: EquipmentCategory;
    title: string;
    desc: string;
    icon: typeof Router;
  }> = [
    { id: 'router', title: adv.categoryRouter, desc: adv.categoryRouterDesc, icon: Router },
    { id: 'mesh-system', title: adv.categoryMesh, desc: adv.categoryMeshDesc, icon: Network },
    { id: 'access-point', title: adv.categoryAp, desc: adv.categoryApDesc, icon: Radio },
    { id: 'switch', title: adv.categorySwitch, desc: adv.categorySwitchDesc, icon: Server },
    { id: 'gateway', title: adv.categoryGateway, desc: adv.categoryGatewayDesc, icon: Router },
  ];

  const connectionModes = [
    { id: 'wired' as const, title: adv.connModeWired, desc: adv.connModeWiredDesc, icon: Server },
    { id: 'wifi' as const, title: adv.connModeWifi, desc: adv.connModeWifiDesc, icon: Wifi },
    { id: 'mixed' as const, title: adv.connModeMixed, desc: adv.connModeMixedDesc, icon: Network },
  ];

  const workloads = [
    { id: 'general' as const, title: adv.workloadGeneral, desc: adv.workloadGeneralDesc, icon: Laptop },
    { id: 'remote-work' as const, title: adv.workloadRemoteWork, desc: adv.workloadRemoteWorkDesc, icon: Building },
    { id: 'gaming' as const, title: adv.workloadGaming, desc: adv.workloadGamingDesc, icon: Gamepad2 },
    { id: 'streaming-media' as const, title: adv.workloadStreaming, desc: adv.workloadStreamingDesc, icon: Tv },
    { id: 'high-throughput-lan' as const, title: adv.workloadLan, desc: adv.workloadLanDesc, icon: Server },
  ];

  const scales = [
    { id: 'apartment' as const, title: adv.scaleApartment, desc: adv.scaleApartmentDesc, icon: Building },
    { id: 'medium-home' as const, title: adv.scaleMediumHome, desc: adv.scaleMediumHomeDesc, icon: Home },
    { id: 'large-multi-story' as const, title: adv.scaleLargeHome, desc: adv.scaleLargeHomeDesc, icon: Building2 },
    { id: 'small-office' as const, title: adv.scaleSmallOffice, desc: adv.scaleSmallOfficeDesc, icon: Store },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Introduction */}
      <div>
        <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-nd-text">
          {adv.step1Title}
        </h3>
        <p className="text-sm text-nd-text-secondary mt-1">
          {adv.step1Subtitle}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30 rounded-lg text-sm"
        >
          {error}
        </div>
      )}

      {/* 1. Category Selection */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.categoryLabel} <span className="text-nd-status-offline">*</span>
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.categoryHint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => {
            const isSelected = values.preferredCategory === cat.id;
            const Icon = cat.icon;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChange({ preferredCategory: cat.id })}
                className={cn(
                  'flex items-start gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer',
                  'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                  isSelected
                    ? 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
                    : 'bg-nd-surface/50 border-nd-border hover:bg-nd-surface-hover hover:border-nd-text-secondary/40'
                )}
                aria-pressed={isSelected}
              >
                <div
                  className={cn(
                    'p-2 rounded-lg shrink-0 mt-0.5 transition-colors',
                    isSelected
                      ? 'bg-nd-teal/15 text-nd-teal'
                      : 'bg-nd-bg-secondary text-nd-text-secondary'
                  )}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-heading font-bold text-sm text-nd-text leading-tight">
                    {cat.title}
                  </p>
                  <p className="text-xs text-nd-text-secondary leading-snug line-clamp-2">
                    {cat.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 2. Connection Mode Selection */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.connectionModeLabel}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.connectionModeHint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {connectionModes.map((mode) => {
            const isSelected = (values.connectionMode ?? 'mixed') === mode.id;
            const Icon = mode.icon;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChange({ connectionMode: mode.id })}
                className={cn(
                  'flex items-start gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer',
                  'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                  isSelected
                    ? 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
                    : 'bg-nd-surface/50 border-nd-border hover:bg-nd-surface-hover hover:border-nd-text-secondary/40'
                )}
                aria-pressed={isSelected}
              >
                <div
                  className={cn(
                    'p-2 rounded-lg shrink-0 mt-0.5 transition-colors',
                    isSelected
                      ? 'bg-nd-teal/15 text-nd-teal'
                      : 'bg-nd-bg-secondary text-nd-text-secondary'
                  )}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-heading font-semibold text-sm text-nd-text leading-tight">
                    {mode.title}
                  </p>
                  <p className="text-xs text-nd-text-secondary leading-snug">
                    {mode.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 3. Primary Workload Selection */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.workloadLabel}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.workloadHint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {workloads.map((workload) => {
            const isSelected = (values.workload ?? 'general') === workload.id;
            const Icon = workload.icon;

            return (
              <button
                key={workload.id}
                type="button"
                onClick={() => onChange({ workload: workload.id })}
                className={cn(
                  'flex items-start gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer',
                  'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                  isSelected
                    ? 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
                    : 'bg-nd-surface/50 border-nd-border hover:bg-nd-surface-hover hover:border-nd-text-secondary/40'
                )}
                aria-pressed={isSelected}
              >
                <div
                  className={cn(
                    'p-2 rounded-lg shrink-0 mt-0.5 transition-colors',
                    isSelected
                      ? 'bg-nd-teal/15 text-nd-teal'
                      : 'bg-nd-bg-secondary text-nd-text-secondary'
                  )}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-heading font-semibold text-sm text-nd-text leading-tight">
                    {workload.title}
                  </p>
                  <p className="text-xs text-nd-text-secondary leading-snug line-clamp-2">
                    {workload.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 4. Deployment Scale Selection */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.scaleLabel}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.scaleHint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {scales.map((scale) => {
            const isSelected = (values.deploymentScale ?? 'medium-home') === scale.id;
            const Icon = scale.icon;

            return (
              <button
                key={scale.id}
                type="button"
                onClick={() => onChange({ deploymentScale: scale.id })}
                className={cn(
                  'flex flex-col items-start gap-2 p-3.5 rounded-xl border text-start transition-all cursor-pointer',
                  'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                  isSelected
                    ? 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
                    : 'bg-nd-surface/50 border-nd-border hover:bg-nd-surface-hover hover:border-nd-text-secondary/40'
                )}
                aria-pressed={isSelected}
              >
                <div
                  className={cn(
                    'p-2 rounded-lg transition-colors',
                    isSelected
                      ? 'bg-nd-teal/15 text-nd-teal'
                      : 'bg-nd-bg-secondary text-nd-text-secondary'
                  )}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-heading font-semibold text-sm text-nd-text leading-tight">
                    {scale.title}
                  </p>
                  <p className="text-xs text-nd-text-secondary leading-snug line-clamp-2">
                    {scale.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
};
