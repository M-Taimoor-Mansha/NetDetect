import { type FC } from 'react';
import { X, ArrowRightLeft, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import type { EquipmentItem } from '../types/equipment.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface EquipmentCompareTrayProps {
  selectedItems: EquipmentItem[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onOpenCompareModal: () => void;
}

export const EquipmentCompareTray: FC<EquipmentCompareTrayProps> = ({
  selectedItems,
  onRemoveItem,
  onClearAll,
  onOpenCompareModal,
}) => {
  const { t } = useI18n();
  const eq = t.equipment;

  if (selectedItems.length === 0) return null;

  const canCompare = selectedItems.length >= 2;

  return (
    <div
      role="region"
      aria-label={eq.compareTrayAriaLabel}
      aria-live="polite"
      className="fixed bottom-0 inset-x-0 z-40 p-4 bg-nd-surface/95 backdrop-blur-md border-t border-nd-border shadow-2xl transition-all duration-300"
    >
      <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Left Side: Summary & Selected Item Chips */}
        <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-nd-teal/10 text-nd-teal">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <span className="font-heading font-bold text-nd-text block sm:inline">{eq.compareHardwareTitle} </span>
              <span className="font-mono text-nd-text-secondary">
                {eq.selectedDevicesCount.replace('{count}', String(selectedItems.length))} {selectedItems.length < 2 && eq.selectAtLeastTwo}
              </span>
            </div>
          </div>

          {/* Chips */}
          <div className="flex items-center gap-2 flex-wrap">
            {selectedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nd-bg-secondary border border-nd-border text-xs font-mono text-nd-text shadow-2xs"
              >
                <span className="font-bold text-nd-teal text-[11px]"><bdi>{item.manufacturer}</bdi></span>
                <span className="truncate max-w-[140px]"><bdi>{item.model}</bdi></span>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  className="p-0.5 rounded-full hover:bg-nd-border text-nd-text-secondary hover:text-nd-text cursor-pointer transition-colors"
                  aria-label={eq.removeDeviceAriaLabel.replace('{model}', item.model)}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Clear and Compare Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1 text-xs font-mono text-nd-text-secondary hover:text-nd-text transition-colors cursor-pointer px-2 py-1.5 rounded hover:bg-nd-bg-secondary"
            aria-label={eq.clearAllAriaLabel}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{eq.clearAll}</span>
          </button>

          <Button
            variant="forest"
            size="sm"
            onClick={onOpenCompareModal}
            disabled={!canCompare}
            className="text-xs shadow-sm font-semibold"
            aria-label={`Compare ${selectedItems.length} selected devices`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 me-1 rtl:rotate-180" />
            <span>{eq.compareDevicesBtn.replace('{count}', String(selectedItems.length))}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
