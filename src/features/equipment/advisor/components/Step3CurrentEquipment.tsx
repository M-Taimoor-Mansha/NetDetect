import { type FC } from 'react';
import { ShieldCheck, AlertCircle, HelpCircle } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { EquipmentCategory, WiFiGeneration } from '../../types/equipment.ts';
import { cn } from '../../../../lib/utils.ts';
import catalogJson from '../../catalog/equipment.json' with { type: 'json' };

export interface Step3Values {
  mode: 'catalog' | 'custom' | 'unknown';
  catalogModelId?: string;
  customItem?: {
    manufacturer?: string;
    model?: string;
    wanPortSpeedMbps?: number;
    lanPortSpeedMbps?: number;
    wifiGeneration?: WiFiGeneration;
    sqmCapable?: boolean | 'unknown';
  };
}

export interface Step3CurrentEquipmentProps {
  values: Step3Values;
  onChange: (updates: Partial<Step3Values>) => void;
  error?: string;
}

type CatalogModel = { id: string; manufacturer: string; model: string; category: EquipmentCategory };
const catalogModels: CatalogModel[] = (catalogJson as { models: CatalogModel[] }).models.map((m) => ({
  id: m.id,
  manufacturer: m.manufacturer,
  model: m.model,
  category: m.category,
}));

const wifiGenerations: Array<{ id: WiFiGeneration; label: string }> = [
  { id: 'wifi-5', label: 'Wi-Fi 5 (802.11ac)' },
  { id: 'wifi-6', label: 'Wi-Fi 6 (802.11ax)' },
  { id: 'wifi-6e', label: 'Wi-Fi 6E' },
  { id: 'wifi-7', label: 'Wi-Fi 7 (802.11be)' },
];

export const Step3CurrentEquipment: FC<Step3CurrentEquipmentProps> = ({
  values,
  onChange,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  const modes: Array<{ id: Step3Values['mode']; title: string; desc: string; icon: typeof ShieldCheck }> = [
    { id: 'catalog', title: adv.modeCatalog, desc: adv.modeCatalogDesc, icon: ShieldCheck },
    { id: 'custom', title: adv.modeCustom, desc: adv.modeCustomDesc, icon: AlertCircle },
    { id: 'unknown', title: adv.modeUnknown, desc: adv.modeUnknownDesc, icon: HelpCircle },
  ];

  const handleModeChange = (mode: Step3Values['mode']) => {
    onChange({ mode, catalogModelId: undefined, customItem: undefined });
  };

  const updateCustomItem = (updates: Partial<NonNullable<Step3Values['customItem']>>) => {
    onChange({ customItem: { ...values.customItem, ...updates } });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Introduction */}
      <div>
        <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-nd-text">
          {adv.step3Title}
        </h3>
        <p className="text-sm text-nd-text-secondary mt-1">{adv.step3Subtitle}</p>
      </div>

      {/* Mode selector cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label={adv.step3Title}>
        {modes.map(({ id, title, desc, icon: Icon }) => {
          const isSelected = values.mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleModeChange(id)}
              aria-pressed={isSelected}
              className={cn(
                'flex items-start gap-3 p-4 rounded-xl border text-start transition-all cursor-pointer',
                'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                isSelected
                  ? 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
                  : 'bg-nd-surface/50 border-nd-border hover:bg-nd-surface-hover hover:border-nd-text-secondary/40'
              )}
            >
              <div
                className={cn(
                  'p-2 rounded-lg shrink-0 mt-0.5 transition-colors',
                  isSelected ? 'bg-nd-teal/15 text-nd-teal' : 'bg-nd-bg-secondary text-nd-text-secondary'
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <p className="font-heading font-bold text-sm text-nd-text leading-tight">{title}</p>
                <p className="text-xs text-nd-text-secondary leading-snug">{desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Catalog mode: select from verified catalog */}
      {values.mode === 'catalog' && (
        <div className="space-y-3 animate-in slide-in-from-top-1 duration-150">
          <label htmlFor="catalog-select" className="block text-xs font-semibold text-nd-text">
            {adv.catalogSelectLabel}
          </label>
          <select
            id="catalog-select"
            value={values.catalogModelId ?? ''}
            onChange={(e) => onChange({ catalogModelId: e.target.value || undefined })}
            className={cn(
              'w-full max-w-md px-3 py-2.5 rounded-lg border text-sm bg-nd-surface text-nd-text',
              'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
              'appearance-none cursor-pointer'
            )}
          >
            <option value="">{adv.catalogSelectPlaceholder}</option>
            {catalogModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.manufacturer} {m.model}
              </option>
            ))}
          </select>

          {values.catalogModelId && (
            <div className="flex items-center gap-2 mt-1 animate-in fade-in duration-150">
              <ShieldCheck className="w-3.5 h-3.5 text-nd-teal shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-nd-teal">{adv.verifiedSpecsBadge}</span>
            </div>
          )}
        </div>
      )}

      {/* Custom mode: manual spec entry */}
      {values.mode === 'custom' && (
        <div className="space-y-5 animate-in slide-in-from-top-1 duration-150">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-nd-amber shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-nd-amber">{adv.unverifiedSpecsBadge}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Manufacturer */}
            <div className="space-y-1">
              <label htmlFor="custom-mfg" className="block text-xs font-semibold text-nd-text">
                {adv.customMfgLabel}
              </label>
              <input
                id="custom-mfg"
                type="text"
                maxLength={80}
                value={values.customItem?.manufacturer ?? ''}
                onChange={(e) => updateCustomItem({ manufacturer: e.target.value || undefined })}
                placeholder="e.g. ASUS"
                className={cn(
                  'w-full px-3 py-2 rounded-lg border text-sm bg-nd-surface text-nd-text',
                  'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                  'placeholder:text-nd-text-tertiary'
                )}
              />
            </div>

            {/* Model */}
            <div className="space-y-1">
              <label htmlFor="custom-model" className="block text-xs font-semibold text-nd-text">
                {adv.customModelLabel}
              </label>
              <input
                id="custom-model"
                type="text"
                maxLength={80}
                value={values.customItem?.model ?? ''}
                onChange={(e) => updateCustomItem({ model: e.target.value || undefined })}
                placeholder="e.g. RT-AX88U"
                className={cn(
                  'w-full px-3 py-2 rounded-lg border text-sm bg-nd-surface text-nd-text',
                  'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                  'placeholder:text-nd-text-tertiary'
                )}
              />
            </div>

            {/* WAN Port Speed */}
            <div className="space-y-1">
              <label htmlFor="custom-wan-speed" className="block text-xs font-semibold text-nd-text">
                {adv.customWanSpeedLabel}
              </label>
              <input
                id="custom-wan-speed"
                type="number"
                min={100}
                max={10000}
                step={100}
                value={values.customItem?.wanPortSpeedMbps ?? ''}
                onChange={(e) =>
                  updateCustomItem({ wanPortSpeedMbps: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="e.g. 1000"
                className={cn(
                  'w-full px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface text-nd-text',
                  'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                  'placeholder:text-nd-text-tertiary'
                )}
              />
            </div>

            {/* LAN Port Speed */}
            <div className="space-y-1">
              <label htmlFor="custom-lan-speed" className="block text-xs font-semibold text-nd-text">
                {adv.customLanSpeedLabel}
              </label>
              <input
                id="custom-lan-speed"
                type="number"
                min={100}
                max={10000}
                step={100}
                value={values.customItem?.lanPortSpeedMbps ?? ''}
                onChange={(e) =>
                  updateCustomItem({ lanPortSpeedMbps: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="e.g. 1000"
                className={cn(
                  'w-full px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface text-nd-text',
                  'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                  'placeholder:text-nd-text-tertiary'
                )}
              />
            </div>
          </div>

          {/* Wi-Fi generation */}
          <div className="space-y-2">
            <label htmlFor="custom-wifi-gen" className="block text-xs font-semibold text-nd-text">
              {adv.customWifiGenLabel}
            </label>
            <select
              id="custom-wifi-gen"
              value={values.customItem?.wifiGeneration ?? ''}
              onChange={(e) =>
                updateCustomItem({
                  wifiGeneration: e.target.value ? (e.target.value as WiFiGeneration) : undefined,
                })
              }
              className={cn(
                'w-full max-w-xs px-3 py-2.5 rounded-lg border text-sm bg-nd-surface text-nd-text',
                'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
                'appearance-none cursor-pointer'
              )}
            >
              <option value="">{adv.unknownLabel}</option>
              {wifiGenerations.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          {/* SQM capable */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-nd-text">{adv.customSqmLabel}</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={adv.customSqmLabel}>
              {([
                { v: true, label: adv.customSqmYes },
                { v: false, label: adv.customSqmNo },
                { v: 'unknown' as const, label: adv.customSqmUnknown },
              ] as const).map(({ v, label }) => (
                <label
                  key={String(v)}
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all',
                    'focus-within:outline-2 focus-within:outline-nd-teal focus-within:outline-offset-1',
                    values.customItem?.sqmCapable === v
                      ? 'bg-nd-forest text-nd-surface border-nd-forest'
                      : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
                  )}
                >
                  <input
                    type="radio"
                    name="sqmCapable"
                    value={String(v)}
                    checked={values.customItem?.sqmCapable === v}
                    onChange={() => updateCustomItem({ sqmCapable: v })}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unknown mode: just explanatory text */}
      {values.mode === 'unknown' && (
        <div className="p-4 rounded-xl bg-nd-bg-secondary border border-nd-border text-sm text-nd-text-secondary space-y-1 animate-in fade-in duration-150">
          <p className="font-semibold text-nd-text">{adv.modeUnknown}</p>
          <p>{adv.modeUnknownDesc}</p>
        </div>
      )}

      {/* Privacy guarantee badge — always visible */}
      <div className="flex items-start gap-3 p-3 rounded-xl bg-nd-teal/5 border border-nd-teal/20">
        <ShieldCheck className="w-4 h-4 text-nd-teal mt-0.5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-nd-teal">{adv.privacyGuaranteeBadge}</p>
          <p className="text-xs text-nd-text-secondary">{adv.privacyGuaranteeText}</p>
        </div>
      </div>
    </div>
  );
};
