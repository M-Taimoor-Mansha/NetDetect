import { useEffect, type FC } from 'react';
import { X, ArrowRightLeft, ShieldCheck, Check } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { CandidateEvaluation } from '../types.ts';
import { cn } from '../../../../lib/utils.ts';

export interface CandidateComparisonModalProps {
  isOpen: boolean;
  selectedCandidates: CandidateEvaluation[];
  onClose: () => void;
  onRemoveCandidate: (id: string) => void;
}

export const CandidateComparisonModal: FC<CandidateComparisonModalProps> = ({
  isOpen,
  selectedCandidates,
  onClose,
  onRemoveCandidate,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  // Escape key, body scroll lock, and focus restoration
  useEffect(() => {
    if (!isOpen) return;

    const previousActiveElement = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveElement?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen || selectedCandidates.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        className={cn(
          'relative w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden',
          'bg-nd-surface border-nd-border text-nd-text'
        )}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-nd-border bg-nd-bg-secondary/40 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-nd-teal" aria-hidden="true" />
              <h3 id="comparison-modal-title" className="font-heading font-extrabold text-lg sm:text-xl text-nd-text">
                {adv.comparisonTitle}
              </h3>
            </div>
            <p className="text-xs text-nd-text-secondary">
              {adv.comparisonSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={adv.closeModal}
            className="p-2 rounded-xl text-nd-text-secondary hover:text-nd-text hover:bg-nd-surface transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-teal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Table Body (Scrollable) */}
        <div className="overflow-auto p-4 sm:p-6 flex-1">
          <table className="w-full text-start text-xs border-collapse">
            <thead>
              <tr className="border-b border-nd-border">
                <th scope="col" className="p-3 w-40 font-heading font-bold text-nd-text-secondary uppercase tracking-wider text-[11px]">
                  {adv.compRowDevice}
                </th>
                {selectedCandidates.map(({ equipment, overallScore, isEligible }) => (
                  <th key={equipment.id} scope="col" className="p-3 min-w-[200px] align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase font-bold text-nd-teal">
                          {equipment.manufacturer}
                        </span>
                        <h4 className="font-heading font-bold text-sm text-nd-text">
                          {equipment.model}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-nd-forest text-nd-surface">
                            {overallScore}/100
                          </span>
                          {isEligible ? (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-nd-teal/15 text-nd-teal">
                              {adv.eligibleMatchBadge}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-nd-status-offline-bg text-nd-status-offline">
                              {adv.disqualifiedBadge}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveCandidate(equipment.id)}
                        className="p-1 rounded text-nd-text-tertiary hover:text-nd-status-offline transition-colors"
                        aria-label={`Remove ${equipment.model} from comparison`}
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-nd-border/60">
              {/* Category */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowCategory}
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3 font-medium capitalize">
                    {equipment.category.replace('-', ' ')}
                  </td>
                ))}
              </tr>

              {/* Verified Status */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  Verification
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3 font-medium">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-teal/10 text-nd-teal">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {adv.verifiedCatalogSpec}
                    </span>
                  </td>
                ))}
              </tr>

              {/* WAN Interface */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowWan}
                </td>
                {selectedCandidates.map(({ equipment }) => {
                  const wanStr = equipment.interfaces.wanPorts
                    .map((p) => `${p.speedMbps >= 1000 ? `${p.speedMbps / 1000} Gbps` : `${p.speedMbps} Mbps`} (${p.type})`)
                    .join(', ');
                  return (
                    <td key={equipment.id} className="p-3 font-mono">
                      {wanStr || 'None'}
                    </td>
                  );
                })}
              </tr>

              {/* LAN Ports */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowLan}
                </td>
                {selectedCandidates.map(({ equipment }) => {
                  const lanStr = equipment.interfaces.lanPorts
                    .map((p) => `${p.count}x ${p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`}`)
                    .join(' + ');
                  return (
                    <td key={equipment.id} className="p-3 font-mono">
                      {lanStr || 'None'}
                    </td>
                  );
                })}
              </tr>

              {/* Wi-Fi Generation & Bands */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowWifi}
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3">
                    {equipment.wireless.generation !== 'none' ? (
                      <div className="space-y-0.5">
                        <span className="font-semibold text-nd-text capitalize">
                          {equipment.wireless.generation}
                        </span>
                        <p className="font-mono text-xs text-nd-text-secondary">
                          {equipment.wireless.bands.join(', ')}
                        </p>
                      </div>
                    ) : (
                      <span className="text-nd-text-tertiary italic">{adv.wiredOnlyLabel}</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* Smart Queue Management */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowSqm}
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3">
                    {equipment.software.sqmSupport.capable === true ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-nd-teal">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {adv.supportedLabel}
                        </span>
                        {equipment.software.sqmSupport.algorithmsSupported.length > 0 && (
                          <p className="font-mono text-[11px] text-nd-text-secondary">
                            {equipment.software.sqmSupport.algorithmsSupported.join(', ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-nd-status-offline font-medium">{adv.unsupportedLabel}</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* OpenWrt */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowOpenwrt}
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3 font-mono capitalize">
                    {equipment.software.openSourceFirmwareSupport.openwrt || adv.unsupportedLabel}
                  </td>
                ))}
              </tr>

              {/* Hardware SoC & Memory */}
              <tr>
                <td className="p-3 font-semibold text-nd-text-secondary bg-nd-bg-secondary/30">
                  {adv.compRowHardware}
                </td>
                {selectedCandidates.map(({ equipment }) => (
                  <td key={equipment.id} className="p-3 font-mono space-y-0.5">
                    <p className="text-nd-text font-bold">
                      {equipment.hardware.socManufacturer} {equipment.hardware.socModel}
                    </p>
                    <p className="text-nd-text-secondary text-[11px]">
                      RAM: {equipment.hardware.ramMb} MB | Flash: {equipment.hardware.flashMb} MB
                    </p>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-nd-border bg-nd-bg-secondary/20 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-nd-forest text-nd-surface font-heading font-bold text-xs hover:bg-nd-forest/90 transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal"
          >
            {adv.closeModal}
          </button>
        </div>
      </div>
    </div>
  );
};
