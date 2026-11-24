import { type FC } from 'react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { EquipmentCategory, WiFiGeneration } from '../../types/equipment.ts';
import type { AdvisorCriterionId } from '../types.ts';
import { cn } from '../../../../lib/utils.ts';

export interface Step2Values {
  wanDownMbps?: number;
  wanUpMbps?: number;
  lanPortCount?: number;
  lanPortSpeedMbps?: number;
  minWifiGeneration?: WiFiGeneration;
  requiredBands?: Array<'2.4GHz' | '5GHz' | '6GHz'>;
  sqmRequired?: boolean;
  sqmTargetMbps?: number;
  ipv6Required?: boolean;
  vlanRequired?: boolean;
  wireguardRequired?: boolean;
  openwrtRequired?: boolean;
  openwrtMinTier?: 'official' | 'community';
  hardConstraints?: AdvisorCriterionId[];
}

export interface Step2RequirementsProps {
  values: Step2Values;
  onChange: (updates: Partial<Step2Values>) => void;
  category?: EquipmentCategory;
  error?: string;
}

const WAN_PRESETS = [100, 300, 500, 1000, 2500];
const LAN_PORT_PRESETS = [1, 4, 8];

function toggleHardConstraint(
  current: AdvisorCriterionId[] | undefined,
  criterionId: AdvisorCriterionId,
  checked: boolean
): AdvisorCriterionId[] {
  const arr = current ?? [];
  if (checked) {
    return arr.includes(criterionId) ? arr : [...arr, criterionId];
  }
  return arr.filter((c) => c !== criterionId);
}

function isHardConstraint(current: AdvisorCriterionId[] | undefined, id: AdvisorCriterionId): boolean {
  return (current ?? []).includes(id);
}

/** Small reusable preset-button strip */
const PresetStrip: FC<{
  presets: number[];
  value: number | undefined;
  onSelect: (v: number) => void;
  unit?: string;
  'aria-label'?: string;
}> = ({ presets, value, onSelect, unit = '', 'aria-label': ariaLabel }) => (
  <div className="flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
    {presets.map((p) => (
      <button
        key={p}
        type="button"
        onClick={() => onSelect(p)}
        aria-pressed={value === p}
        className={cn(
          'px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer',
          'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
          value === p
            ? 'bg-nd-teal text-nd-surface border-nd-teal'
            : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
        )}
      >
        {p}{unit}
      </button>
    ))}
  </div>
);

/** Hard constraint toggle */
const HardConstraintToggle: FC<{
  id: AdvisorCriterionId;
  hardConstraints: AdvisorCriterionId[] | undefined;
  label: string;
  onChange: (ids: AdvisorCriterionId[]) => void;
}> = ({ id, hardConstraints, label, onChange }) => {
  const checked = isHardConstraint(hardConstraints, id);
  return (
    <label className="flex items-center gap-2 mt-2 cursor-pointer group">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(toggleHardConstraint(hardConstraints, id, e.target.checked))}
        className="w-3.5 h-3.5 rounded border-nd-border accent-nd-forest"
        aria-label={label}
      />
      <span className="text-xs text-nd-text-secondary group-hover:text-nd-text transition-colors">
        {label}
      </span>
    </label>
  );
};

export const Step2Requirements: FC<Step2RequirementsProps> = ({
  values,
  onChange,
  category,
  error,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;
  const isSwitch = category === 'switch';

  const handleHardConstraintChange = (ids: AdvisorCriterionId[]) => {
    onChange({ hardConstraints: ids });
  };

  const wifiGenerations: Array<{ id: WiFiGeneration | undefined; label: string }> = [
    { id: undefined, label: adv.wifiGenAny },
    { id: 'wifi-6', label: adv.wifiGen6 },
    { id: 'wifi-6e', label: adv.wifiGen6e },
    { id: 'wifi-7', label: adv.wifiGen7 },
  ];

  const lanSpeeds: Array<{ mbps: number; label: string }> = [
    { mbps: 1000, label: adv.lanSpeed1G },
    { mbps: 2500, label: adv.lanSpeed25G },
    { mbps: 10000, label: adv.lanSpeed10G },
  ];

  const advancedFeatures: Array<{
    key: keyof Step2Values;
    label: string;
    criterionId: AdvisorCriterionId;
  }> = [
    { key: 'ipv6Required', label: adv.featIpv6, criterionId: 'ipv6-support' },
    { key: 'vlanRequired', label: adv.featVlan, criterionId: 'vlan-support' },
    { key: 'wireguardRequired', label: adv.featWireguard, criterionId: 'wireguard-vpn' },
    { key: 'openwrtRequired', label: adv.featOpenwrt, criterionId: 'openwrt-support' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Introduction */}
      <div>
        <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-nd-text">
          {adv.step2Title}
        </h3>
        <p className="text-sm text-nd-text-secondary mt-1">{adv.step2Subtitle}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30 rounded-lg text-sm"
        >
          {error}
        </div>
      )}

      {/* 1. WAN Throughput */}
      <fieldset className="space-y-4">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.wanThroughputTitle}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.wanThroughputDesc}</p>
        </div>

        {/* Download */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-nd-text">{adv.wanDownLabel}</label>
          <PresetStrip
            presets={WAN_PRESETS}
            value={values.wanDownMbps}
            onSelect={(v) => onChange({ wanDownMbps: v })}
            unit=" Mbps"
            aria-label={adv.wanDownLabel}
          />
          <input
            type="number"
            min={10}
            max={10000}
            step={10}
            value={values.wanDownMbps ?? ''}
            onChange={(e) =>
              onChange({ wanDownMbps: e.target.value ? Number(e.target.value) : undefined })
            }
            placeholder="e.g. 500"
            aria-label={adv.wanDownLabel}
            className={cn(
              'mt-1 w-36 px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface',
              'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
              'placeholder:text-nd-text-tertiary text-nd-text'
            )}
          />
          <HardConstraintToggle
            id="wan-throughput"
            hardConstraints={values.hardConstraints}
            label={adv.markAsHardConstraint}
            onChange={handleHardConstraintChange}
          />
        </div>

        {/* Upload */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-nd-text">{adv.wanUpLabel}</label>
          <PresetStrip
            presets={WAN_PRESETS}
            value={values.wanUpMbps}
            onSelect={(v) => onChange({ wanUpMbps: v })}
            unit=" Mbps"
            aria-label={adv.wanUpLabel}
          />
          <input
            type="number"
            min={10}
            max={10000}
            step={10}
            value={values.wanUpMbps ?? ''}
            onChange={(e) =>
              onChange({ wanUpMbps: e.target.value ? Number(e.target.value) : undefined })
            }
            placeholder="e.g. 100"
            aria-label={adv.wanUpLabel}
            className={cn(
              'mt-1 w-36 px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface',
              'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
              'placeholder:text-nd-text-tertiary text-nd-text'
            )}
          />
        </div>
      </fieldset>

      {/* 2. LAN Ports */}
      <fieldset className="space-y-4">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.lanPortsTitle}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.lanPortsDesc}</p>
        </div>

        {/* Port count */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-nd-text">{adv.lanPortCountLabel}</label>
          <PresetStrip
            presets={LAN_PORT_PRESETS}
            value={values.lanPortCount}
            onSelect={(v) => onChange({ lanPortCount: v })}
            aria-label={adv.lanPortCountLabel}
          />
          <input
            type="number"
            min={1}
            max={48}
            step={1}
            value={values.lanPortCount ?? ''}
            onChange={(e) =>
              onChange({ lanPortCount: e.target.value ? Number(e.target.value) : undefined })
            }
            placeholder="e.g. 4"
            aria-label={adv.lanPortCountLabel}
            className={cn(
              'mt-1 w-36 px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface',
              'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
              'placeholder:text-nd-text-tertiary text-nd-text'
            )}
          />
        </div>

        {/* Port speed */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-nd-text">{adv.lanPortSpeedLabel}</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={adv.lanPortSpeedLabel}>
            {lanSpeeds.map(({ mbps, label }) => (
              <label
                key={mbps}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all',
                  'focus-within:outline-2 focus-within:outline-nd-teal focus-within:outline-offset-1',
                  values.lanPortSpeedMbps === mbps
                    ? 'bg-nd-teal text-nd-surface border-nd-teal'
                    : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
                )}
              >
                <input
                  type="radio"
                  name="lanSpeed"
                  value={mbps}
                  checked={values.lanPortSpeedMbps === mbps}
                  onChange={() => onChange({ lanPortSpeedMbps: mbps })}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
          <HardConstraintToggle
            id="lan-ports-speed"
            hardConstraints={values.hardConstraints}
            label={adv.markAsHardConstraint}
            onChange={handleHardConstraintChange}
          />
        </div>
      </fieldset>

      {/* 3. Wi-Fi (hidden for switch category) */}
      {!isSwitch && (
        <fieldset className="space-y-4">
          <div>
            <legend className="font-heading font-bold text-sm text-nd-text">{adv.wifiTitle}</legend>
            <p className="text-xs text-nd-text-secondary mt-0.5">{adv.wifiDesc}</p>
          </div>

          {/* Wi-Fi generation */}
          <div className="space-y-2">
            <label htmlFor="wifi-gen" className="block text-xs font-semibold text-nd-text">
              {adv.wifiGenLabel}
            </label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={adv.wifiGenLabel}>
              {wifiGenerations.map(({ id, label }) => (
                <label
                  key={id ?? 'any'}
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all',
                    'focus-within:outline-2 focus-within:outline-nd-teal focus-within:outline-offset-1',
                    values.minWifiGeneration === id
                      ? 'bg-nd-teal text-nd-surface border-nd-teal'
                      : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
                  )}
                >
                  <input
                    type="radio"
                    name="wifiGen"
                    value={id ?? 'any'}
                    checked={values.minWifiGeneration === id}
                    onChange={() => onChange({ minWifiGeneration: id })}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            {values.minWifiGeneration && (
              <HardConstraintToggle
                id="wifi-generation"
                hardConstraints={values.hardConstraints}
                label={adv.markAsHardConstraint}
                onChange={handleHardConstraintChange}
              />
            )}
          </div>

          {/* Wi-Fi bands */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-nd-text">{adv.wifiBandsLabel}</span>
            <div className="flex flex-wrap gap-3" role="group" aria-label={adv.wifiBandsLabel}>
              {(['2.4GHz', '5GHz', '6GHz'] as const).map((band) => {
                const labels: Record<string, string> = {
                  '2.4GHz': adv.band24,
                  '5GHz': adv.band5,
                  '6GHz': adv.band6,
                };
                const checked = (values.requiredBands ?? []).includes(band);
                return (
                  <label
                    key={band}
                    className={cn(
                      'flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all',
                      'focus-within:outline-2 focus-within:outline-nd-teal focus-within:outline-offset-1',
                      checked
                        ? 'bg-nd-teal text-nd-surface border-nd-teal'
                        : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const current = values.requiredBands ?? [];
                        onChange({
                          requiredBands: e.target.checked
                            ? ([...current, band] as Array<'2.4GHz' | '5GHz' | '6GHz'>)
                            : current.filter((b) => b !== band),
                        });
                      }}
                      className="sr-only"
                    />
                    {labels[band]}
                  </label>
                );
              })}
            </div>
          </div>
        </fieldset>
      )}

      {/* Switch note if applicable */}
      {isSwitch && (
        <div className="p-3 rounded-lg bg-nd-bg-secondary border border-nd-border text-sm text-nd-text-secondary">
          {adv.wifiNotApplicableSwitch}
        </div>
      )}

      {/* 4. SQM / Bufferbloat */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">{adv.sqmTitle}</legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.sqmDesc}</p>
        </div>

        <label className="flex items-center gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={values.sqmRequired ?? false}
            onChange={(e) =>
              onChange({ sqmRequired: e.target.checked, sqmTargetMbps: e.target.checked ? values.sqmTargetMbps : undefined })
            }
            className="w-4 h-4 rounded border-nd-border accent-nd-forest"
          />
          <span className="text-sm font-medium text-nd-text group-hover:text-nd-teal transition-colors">
            {adv.sqmCheckboxLabel}
          </span>
        </label>

        {values.sqmRequired && (
          <div className="ms-7 space-y-2 animate-in slide-in-from-top-1 duration-150">
            <label htmlFor="sqm-target" className="block text-xs font-semibold text-nd-text">
              {adv.sqmTargetSpeedLabel}
            </label>
            <div className="flex items-center gap-3">
              <PresetStrip
                presets={WAN_PRESETS}
                value={values.sqmTargetMbps}
                onSelect={(v) => onChange({ sqmTargetMbps: v })}
                unit=" Mbps"
                aria-label={adv.sqmTargetSpeedLabel}
              />
              <input
                id="sqm-target"
                type="number"
                min={10}
                max={10000}
                step={10}
                value={values.sqmTargetMbps ?? ''}
                onChange={(e) =>
                  onChange({ sqmTargetMbps: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="e.g. 500"
                aria-describedby="sqm-hint"
                className={cn(
                  'w-32 px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface',
                  'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                  'placeholder:text-nd-text-tertiary text-nd-text'
                )}
              />
            </div>
            <p id="sqm-hint" className="text-xs text-nd-text-secondary">{adv.sqmTargetSpeedHint}</p>
            <HardConstraintToggle
              id="sqm-bufferbloat"
              hardConstraints={values.hardConstraints}
              label={adv.markAsHardConstraint}
              onChange={handleHardConstraintChange}
            />
          </div>
        )}
      </fieldset>

      {/* 5. Advanced Features */}
      <fieldset className="space-y-3">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">
            {adv.advancedFeaturesTitle}
          </legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.advancedFeaturesDesc}</p>
        </div>

        <div className="space-y-3">
          {advancedFeatures.map(({ key, label, criterionId }) => {
            const isChecked = Boolean(values[key]);
            return (
              <div key={key}>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      const update: Partial<Step2Values> = { [key]: e.target.checked };
                      if (!e.target.checked) {
                        // Remove hard constraint if feature is unchecked
                        update.hardConstraints = toggleHardConstraint(
                          values.hardConstraints,
                          criterionId,
                          false
                        );
                        if (key === 'openwrtRequired') {
                          update.openwrtMinTier = undefined;
                        }
                      }
                      onChange(update);
                    }}
                    className="w-4 h-4 rounded border-nd-border accent-nd-forest"
                  />
                  <span className="text-sm font-medium text-nd-text group-hover:text-nd-teal transition-colors">
                    {label}
                  </span>
                </label>

                {/* OpenWrt tier selector */}
                {key === 'openwrtRequired' && isChecked && (
                  <div className="ms-7 mt-2 space-y-2 animate-in slide-in-from-top-1 duration-150">
                    <span className="block text-xs font-semibold text-nd-text">{adv.openwrtTierLabel}</span>
                    <div className="flex gap-3" role="radiogroup" aria-label={adv.openwrtTierLabel}>
                      {(['official', 'community'] as const).map((tier) => {
                        const tLabels: Record<string, string> = {
                          official: adv.openwrtTierOfficial,
                          community: adv.openwrtTierCommunity,
                        };
                        return (
                          <label
                            key={tier}
                            className={cn(
                              'flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all',
                              'focus-within:outline-2 focus-within:outline-nd-teal focus-within:outline-offset-1',
                              values.openwrtMinTier === tier
                                ? 'bg-nd-forest text-nd-surface border-nd-forest'
                                : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
                            )}
                          >
                            <input
                              type="radio"
                              name="openwrtTier"
                              value={tier}
                              checked={values.openwrtMinTier === tier}
                              onChange={() => onChange({ openwrtMinTier: tier })}
                              className="sr-only"
                            />
                            {tLabels[tier]}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isChecked && (
                  <div className="ms-7 mt-1">
                    <HardConstraintToggle
                      id={criterionId}
                      hardConstraints={values.hardConstraints}
                      label={adv.markAsHardConstraint}
                      onChange={handleHardConstraintChange}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Hard constraint notice */}
        <p className="text-xs text-nd-text-secondary italic mt-2">{adv.hardConstraintNotice}</p>
      </fieldset>
    </div>
  );
};
