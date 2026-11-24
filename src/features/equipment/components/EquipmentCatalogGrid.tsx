import { useState, useMemo, type FC } from 'react';
import { Search, Filter, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { EquipmentCard } from './EquipmentCard.tsx';
import type { EquipmentItem } from '../types/equipment.ts';
import rawCatalog from '../catalog/equipment.json';
import { useI18n } from '../../../hooks/useI18n.ts';

const catalogItems: EquipmentItem[] = rawCatalog.models as unknown as EquipmentItem[];

export interface EquipmentCatalogGridProps {
  selectedForCompare: EquipmentItem[];
  onToggleCompare: (item: EquipmentItem) => void;
  onViewSpecs: (item: EquipmentItem) => void;
}

type SortOption = 'model-asc' | 'year-desc' | 'speed-desc';

export const EquipmentCatalogGrid: FC<EquipmentCatalogGridProps> = ({
  selectedForCompare,
  onToggleCompare,
  onViewSpecs,
}) => {
  const { t } = useI18n();
  const eq = t.equipment;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedWifiGen, setSelectedWifiGen] = useState<string>('all');
  const [sqmOnly, setSqmOnly] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('model-asc');

  // List of unique manufacturers in the verified catalog
  const manufacturers = useMemo(() => {
    const set = new Set<string>();
    catalogItems.forEach((item) => set.add(item.manufacturer));
    return Array.from(set).sort();
  }, []);

  // Filtered & sorted items
  const filteredItems = useMemo(() => {
    return catalogItems
      .filter((item) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matches =
            item.model.toLowerCase().includes(q) ||
            item.manufacturer.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.hardware.socModel.toLowerCase().includes(q) ||
            item.software.firmwareEcosystem.toLowerCase().includes(q);
          if (!matches) return false;
        }

        // Manufacturer
        if (selectedManufacturer !== 'all' && item.manufacturer !== selectedManufacturer) {
          return false;
        }

        // Category
        if (selectedCategory !== 'all' && item.category !== selectedCategory) {
          return false;
        }

        // Wi-Fi Gen
        if (selectedWifiGen !== 'all' && item.wireless.generation !== selectedWifiGen) {
          return false;
        }

        // SQM
        if (sqmOnly && item.software.sqmSupport.capable !== true) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortOption === 'year-desc') {
          return (b.releaseYear || 0) - (a.releaseYear || 0);
        }
        if (sortOption === 'speed-desc') {
          return b.wireless.maxTheoreticalPhyMbps - a.wireless.maxTheoreticalPhyMbps;
        }
        // Default: model-asc
        return a.model.localeCompare(b.model);
      });
  }, [searchQuery, selectedManufacturer, selectedCategory, selectedWifiGen, sqmOnly, sortOption]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedManufacturer !== 'all' ||
    selectedCategory !== 'all' ||
    selectedWifiGen !== 'all' ||
    sqmOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedManufacturer('all');
    setSelectedCategory('all');
    setSelectedWifiGen('all');
    setSqmOnly(false);
    setSortOption('model-asc');
  };

  const isCompareFull = selectedForCompare.length >= 3;

  return (
    <div className="space-y-5">
      {/* Controls Bar: Search, Filters & Sorting */}
      <div className="space-y-3">
        {/* Row 1: Search Input & Sort Dropdown */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Search Field */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-nd-text-tertiary absolute left-3 top-1/2 -translate-y-1/2 rtl:left-auto rtl:right-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={eq.searchPlaceholder}
              className="w-full pl-9 pr-8 rtl:pl-8 rtl:pr-9 py-2 text-xs font-sans rounded-md border border-nd-border bg-nd-surface text-nd-text placeholder:text-nd-text-tertiary focus:border-nd-forest focus:ring-1 focus:ring-nd-forest/25 focus:outline-none transition-colors"
              aria-label={eq.searchAriaLabel}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 rtl:right-auto rtl:left-2.5 top-1/2 -translate-y-1/2 text-xs text-nd-text-tertiary hover:text-nd-text cursor-pointer p-1"
                aria-label={eq.clearSearchAriaLabel}
              >
                ✕
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-nd-text-tertiary shrink-0" />
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
              className="text-xs font-sans bg-nd-surface border border-nd-border rounded-md px-2.5 py-2 text-nd-text focus:outline-nd-forest cursor-pointer"
              aria-label={eq.sortAriaLabel}
            >
              <option value="model-asc">{eq.sortModelAsc}</option>
              <option value="year-desc">{eq.sortYearDesc}</option>
              <option value="speed-desc">{eq.sortSpeedDesc}</option>
            </select>
          </div>
        </div>

        {/* Row 2: Filter Selectors */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap text-xs font-sans">
          <div className="flex items-center gap-1.5 text-nd-text-tertiary shrink-0">
            <Filter className="w-3 h-3" />
            <span className="text-[11px] uppercase tracking-wider font-semibold">{eq.filtersLabel}</span>
          </div>

          {/* Manufacturer Filter */}
          <select
            value={selectedManufacturer}
            onChange={(e) => setSelectedManufacturer(e.target.value)}
            className="bg-nd-surface border border-nd-border rounded-md px-2.5 py-1.5 text-nd-text focus:outline-nd-forest text-xs cursor-pointer"
            aria-label={eq.filterMfgAriaLabel}
          >
            <option value="all">{eq.filterAllMfg}</option>
            {manufacturers.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-nd-surface border border-nd-border rounded-md px-2.5 py-1.5 text-nd-text focus:outline-nd-forest text-xs cursor-pointer"
            aria-label={eq.filterCategoryAriaLabel}
          >
            <option value="all">{eq.filterAllCategories}</option>
            <option value="router">{eq.categoryRouter}</option>
            <option value="mesh-system">{eq.categoryMesh}</option>
            <option value="gateway">{eq.categoryGateway}</option>
            <option value="access-point">{eq.categoryAccessPoint}</option>
            <option value="switch">{eq.categorySwitch}</option>
            <option value="modem">{eq.categoryModem}</option>
          </select>

          {/* Wi-Fi Generation Filter */}
          <select
            value={selectedWifiGen}
            onChange={(e) => setSelectedWifiGen(e.target.value)}
            className="bg-nd-surface border border-nd-border rounded-md px-2.5 py-1.5 text-nd-text focus:outline-nd-forest text-xs cursor-pointer"
            aria-label={eq.filterWifiGenAriaLabel}
          >
            <option value="all">{eq.filterAllWifi}</option>
            <option value="wifi-7">{eq.wifi7}</option>
            <option value="wifi-6e">{eq.wifi6e}</option>
            <option value="wifi-6">{eq.wifi6}</option>
            <option value="wifi-5">{eq.wifi5}</option>
            <option value="none">{eq.wifiNone}</option>
          </select>

          {/* SQM Toggle Filter */}
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-nd-text text-xs">
            <input
              type="checkbox"
              checked={sqmOnly}
              onChange={(e) => setSqmOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-nd-border text-nd-forest focus:ring-nd-forest cursor-pointer"
            />
            <span>{eq.sqmOnlyLabel}</span>
          </label>

          {/* Reset Filters Action */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1 text-xs text-nd-text-secondary hover:text-nd-forest ms-auto cursor-pointer"
              aria-label={eq.resetFilters}
            >
              <RotateCcw className="w-3 h-3" />
              <span>{eq.resetFilters}</span>
            </button>
          )}
        </div>
      </div>

      {/* Result Counter & Active Filters Display */}
      <div className="flex items-center justify-between text-xs text-nd-text-tertiary px-0.5 flex-wrap gap-2 border-b border-nd-border pb-3">
        <div>
          {eq.showingResults
            .replace('{count}', String(filteredItems.length))
            .replace('{total}', String(catalogItems.length))}
        </div>

        {selectedForCompare.length > 0 && (
          <div className="text-nd-teal font-semibold">
            {eq.selectedForCompareCount.replace('{count}', String(selectedForCompare.length))}
          </div>
        )}
      </div>

      {/* Grid of Equipment Cards */}
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <EquipmentCard
              key={item.id}
              item={item}
              isSelectedForCompare={selectedForCompare.some((i) => i.id === item.id)}
              onToggleCompare={onToggleCompare}
              onViewSpecs={onViewSpecs}
              disableCompare={isCompareFull && !selectedForCompare.some((i) => i.id === item.id)}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="p-12 text-center rounded-xl bg-nd-surface border border-nd-border space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="font-heading font-bold text-lg text-nd-text">
              {eq.noDevicesFoundTitle}
            </h3>
            <p className="text-xs text-nd-text-secondary font-mono leading-relaxed">
              {eq.noDevicesFoundDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-nd-forest text-nd-surface hover:bg-nd-forest-hover text-xs font-medium cursor-pointer transition-colors shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{eq.resetAllFilters}</span>
          </button>
        </div>
      )}
    </div>
  );
};
