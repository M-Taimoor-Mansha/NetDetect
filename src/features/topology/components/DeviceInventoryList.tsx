import { useState, useMemo, type FC } from 'react';
import { Search, Edit2, Trash2, Eye, ShieldCheck, Clock, HelpCircle, HardDrive } from 'lucide-react';
import type { InventoryDevice, NetworkDeviceCategory, DeviceEvidenceState } from '../types/inventory.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface DeviceInventoryListProps {
  devices: InventoryDevice[];
  onSelectDevice: (deviceId: string) => void;
  onEditDevice: (device: InventoryDevice) => void;
  onDeleteDevice: (deviceId: string) => void;
}

export const DeviceInventoryList: FC<DeviceInventoryListProps> = ({
  devices,
  onSelectDevice,
  onEditDevice,
  onDeleteDevice,
}) => {
  const { t } = useI18n();
  const top = t.topology;

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<NetworkDeviceCategory | 'all'>('all');
  const [evidenceFilter, setEvidenceFilter] = useState<DeviceEvidenceState | 'all'>('all');
  const [sortField, setSortField] = useState<'name' | 'category' | 'evidence'>('name');

  // Filter and sort devices
  const filteredDevices = useMemo(() => {
    return devices
      .filter((device) => {
        // Search filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = device.name.toLowerCase().includes(q);
          const matchesIp = device.network.primaryIp?.toLowerCase().includes(q) ?? false;
          const matchesMac = device.network.maskedMac?.toLowerCase().includes(q) ?? false;
          const matchesHost = device.network.hostname?.toLowerCase().includes(q) ?? false;
          const matchesCat = device.category.toLowerCase().includes(q);
          if (!matchesName && !matchesIp && !matchesMac && !matchesHost && !matchesCat) {
            return false;
          }
        }

        // Category filter
        if (categoryFilter !== 'all' && device.category !== categoryFilter) {
          return false;
        }

        // Evidence state filter
        if (evidenceFilter !== 'all' && device.evidenceState !== evidenceFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortField === 'name') {
          return a.name.localeCompare(b.name);
        }
        if (sortField === 'category') {
          return a.category.localeCompare(b.category);
        }
        if (sortField === 'evidence') {
          return a.evidenceState.localeCompare(b.evidenceState);
        }
        return 0;
      });
  }, [devices, searchQuery, categoryFilter, evidenceFilter, sortField]);

  const renderEvidenceBadge = (state: DeviceEvidenceState) => {
    switch (state) {
      case 'user-confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            {top.evidenceConfirmed}
          </span>
        );
      case 'lease-recorded-active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            {top.evidenceLeaseActive}
          </span>
        );
      case 'lease-recorded-expired':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            {top.evidenceLeaseExpired}
          </span>
        );
      case 'inferred-gateway':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
            {top.evidenceInferredGateway}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-nd-surface p-3 rounded-xl border border-nd-border shadow-xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={top.searchPlaceholder}
            className="w-full ps-9 pe-4 py-2 text-sm bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface transition-colors"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as NetworkDeviceCategory | 'all')}
              className="text-xs py-2 ps-3 pe-8 bg-nd-bg-secondary border border-nd-border rounded-lg font-medium text-nd-text-secondary focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="all">{top.filterCategory}</option>
              <option value="router">{top.catRouter}</option>
              <option value="gateway">{top.catGateway}</option>
              <option value="switch">{top.catSwitch}</option>
              <option value="access-point">{top.catAccessPoint}</option>
              <option value="server">{top.catServer}</option>
              <option value="computer">{top.catComputer}</option>
              <option value="mobile">{top.catMobile}</option>
              <option value="printer">{top.catPrinter}</option>
              <option value="iot-smart-home">{top.catIot}</option>
              <option value="nas">{top.catNas}</option>
              <option value="other">{top.catOther}</option>
            </select>
          </div>

          {/* Evidence State Filter */}
          <div className="relative">
            <select
              value={evidenceFilter}
              onChange={(e) => setEvidenceFilter(e.target.value as DeviceEvidenceState | 'all')}
              className="text-xs py-2 ps-3 pe-8 bg-nd-bg-secondary border border-nd-border rounded-lg font-medium text-nd-text-secondary focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="all">{top.filterEvidence}</option>
              <option value="user-confirmed">{top.evidenceConfirmed}</option>
              <option value="lease-recorded-active">{top.evidenceLeaseActive}</option>
              <option value="lease-recorded-expired">{top.evidenceLeaseExpired}</option>
              <option value="inferred-gateway">{top.evidenceInferredGateway}</option>
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="relative">
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as 'name' | 'category' | 'evidence')}
              className="text-xs py-2 ps-3 pe-8 bg-nd-bg-secondary border border-nd-border rounded-lg font-medium text-nd-text-secondary focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="name">{top.sortName}</option>
              <option value="category">{top.sortCategory}</option>
              <option value="evidence">{top.sortEvidence}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Devices Table Container */}
      <div className="overflow-x-auto rounded-xl border border-nd-border bg-nd-surface shadow-xs">
        <table className="w-full text-start border-collapse">
          <thead>
            <tr className="border-b border-nd-border bg-nd-bg-secondary text-[11px] font-mono uppercase tracking-wider text-nd-text-tertiary">
              <th className="py-3 px-4 text-start font-semibold">{top.deviceName}</th>
              <th className="py-3 px-4 text-start font-semibold">{top.deviceIp}</th>
              <th className="py-3 px-4 text-start font-semibold">{top.deviceMac}</th>
              <th className="py-3 px-4 text-start font-semibold">{top.evidenceState}</th>
              <th className="py-3 px-4 text-start font-semibold">{top.deviceInterfaces}</th>
              <th className="py-3 px-4 text-start font-semibold">{top.provenance}</th>
              <th className="py-3 px-4 text-end font-semibold">{top.tableActions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-nd-border text-sm">
            {filteredDevices.length > 0 ? (
              filteredDevices.map((device) => (
                <tr
                  key={device.id}
                  className="hover:bg-nd-bg-secondary transition-colors group cursor-pointer"
                  onClick={() => onSelectDevice(device.id)}
                >
                  {/* Name & Category */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-nd-surface-stone flex items-center justify-center text-nd-text-secondary shrink-0 border border-nd-border">
                        <HardDrive className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-heading font-bold text-nd-text">
                            {device.name}
                          </span>
                          {device.isGateway && (
                            <Badge variant="teal" size="sm">
                              GW
                            </Badge>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-nd-text-tertiary capitalize">
                          {device.category}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Primary IP */}
                  <td className="py-3.5 px-4 font-mono text-xs text-nd-text-secondary">
                    {device.network.primaryIp ? (
                      <bdi>{device.network.primaryIp}</bdi>
                    ) : (
                      <span className="text-slate-400 italic">{top.valNone}</span>
                    )}
                  </td>

                  {/* Masked MAC */}
                  <td className="py-3.5 px-4 font-mono text-xs text-nd-text-secondary">
                    {device.network.maskedMac ? (
                      <bdi>{device.network.maskedMac}</bdi>
                    ) : (
                      <span className="text-slate-400 italic">{top.valNone}</span>
                    )}
                  </td>

                  {/* Evidence State */}
                  <td className="py-3.5 px-4">{renderEvidenceBadge(device.evidenceState)}</td>

                  {/* Interfaces Count */}
                  <td className="py-3.5 px-4 font-mono text-xs text-nd-text-secondary">
                    {device.interfaces.length > 0 ? (
                      <span>{device.interfaces.length} ports</span>
                    ) : (
                      <span className="text-slate-400 italic">0 ports</span>
                    )}
                  </td>

                  {/* Provenance */}
                  <td className="py-3.5 px-4 text-xs text-nd-text-secondary">
                    <span className="font-mono text-[11px] bg-nd-surface-stone px-2 py-0.5 rounded border border-nd-border">
                      {device.provenance.source}
                    </span>
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3.5 px-4 text-end"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectDevice(device.id)}
                        title={top.viewDetailsTitle}
                        className="p-1.5 rounded hover:bg-nd-surface-stone text-nd-text-secondary hover:text-nd-text transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditDevice(device)}
                        title={top.editDevice}
                        className="p-1.5 rounded hover:bg-nd-surface-stone text-nd-text-secondary hover:text-blue-600 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(top.deleteDeviceConfirm)) {
                            onDeleteDevice(device.id);
                          }
                        }}
                        title={top.deleteDevice}
                        className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-12 text-center text-nd-text-tertiary">
                  <div className="max-w-sm mx-auto space-y-2">
                    <HardDrive className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-heading font-bold text-nd-text">
                      {devices.length === 0 ? top.noDevices : top.noMatches}
                    </p>
                    <p className="text-xs text-nd-text-tertiary">
                      {devices.length === 0 ? top.noDevicesDesc : top.noMatchesDesc}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
