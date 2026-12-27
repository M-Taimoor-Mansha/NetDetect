import React, { useState, useEffect, startTransition, type FC } from 'react';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Plus, Trash2 } from 'lucide-react';
import type {
  InventoryDevice,
  NetworkDeviceCategory,
  DeviceInterface,
  InterfaceMediumType,
} from '../types/inventory.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface DeviceEditorModalProps {
  isOpen: boolean;
  editingDevice: InventoryDevice | null;
  onClose: () => void;
  onSave: (device: InventoryDevice) => void;
}

export const DeviceEditorModal: FC<DeviceEditorModalProps> = ({
  isOpen,
  editingDevice,
  onClose,
  onSave,
}) => {
  const { t } = useI18n();
  const top = t.topology;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<NetworkDeviceCategory>('computer');
  const [isGateway, setIsGateway] = useState(false);
  const [ipAddress, setIpAddress] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [hostname, setHostname] = useState('');
  const [notes, setNotes] = useState('');
  const [interfaces, setInterfaces] = useState<DeviceInterface[]>([]);

  useEffect(() => {
    startTransition(() => {
      if (editingDevice) {
        setName(editingDevice.name);
        setCategory(editingDevice.category);
        setIsGateway(editingDevice.isGateway);
        setIpAddress(editingDevice.network.primaryIp ?? '');
        setMacAddress(editingDevice.network.maskedMac ?? '');
        setHostname(editingDevice.network.hostname ?? '');
        setNotes(editingDevice.customNotes ?? '');
        setInterfaces([...editingDevice.interfaces]);
      } else {
        setName('');
        setCategory('computer');
        setIsGateway(false);
        setIpAddress('');
        setMacAddress('');
        setHostname('');
        setNotes('');
        setInterfaces([
          {
            id: `if-${Date.now()}-1`,
            name: 'LAN 1',
            type: 'ethernet',
            speedMbps: 1000,
          },
        ]);
      }
    });
  }, [editingDevice, isOpen]);

  const handleAddInterface = () => {
    setInterfaces((prev) => [
      ...prev,
      {
        id: `if-${Date.now()}-${prev.length + 1}`,
        name: `Port ${prev.length + 1}`,
        type: 'ethernet',
        speedMbps: 1000,
      },
    ]);
  };

  const handleRemoveInterface = (id: string) => {
    setInterfaces((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingDevice) {
      // Update existing device
      const updated: InventoryDevice = {
        ...editingDevice,
        name: name.trim(),
        category,
        isGateway,
        network: {
          ...editingDevice.network,
          primaryIp: ipAddress.trim() || null,
          maskedMac: macAddress.trim() || null,
          hostname: hostname.trim() || null,
        },
        interfaces,
        customNotes: notes.trim() || undefined,
      };
      onSave(updated);
    } else {
      // Create new device
      const created = createInventoryDevice({
        name: name.trim(),
        category,
        isGateway,
        evidenceState: 'user-confirmed',
        primaryIp: ipAddress.trim() || null,
        maskedMac: macAddress.trim() || null,
        hostname: hostname.trim() || null,
        interfaces,
        customNotes: notes.trim() || undefined,
        provenance: {
          source: 'manual',
          confidence: 'user-stated',
          importedAt: new Date().toISOString(),
        },
      });
      onSave(created);
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingDevice ? top.editDevice : top.addDevice}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name and Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.deviceName} *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={top.deviceNamePlaceholder}
              className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.deviceCategory}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NetworkDeviceCategory)}
              className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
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
        </div>

        {/* Gateway Checkbox */}
        <div className="flex items-center gap-2 p-2.5 bg-nd-bg-secondary border border-nd-border rounded-lg">
          <input
            type="checkbox"
            id="isGatewayCheck"
            checked={isGateway}
            onChange={(e) => setIsGateway(e.target.checked)}
            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <label htmlFor="isGatewayCheck" className="text-xs font-medium text-nd-text cursor-pointer">
            {top.gatewayRoleLabel}
          </label>
        </div>

        {/* IP and MAC */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.deviceIp}
            </label>
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="e.g. 192.168.1.1"
              className="w-full text-sm px-3 py-2 font-mono bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.deviceMac}
            </label>
            <input
              type="text"
              value={macAddress}
              onChange={(e) => setMacAddress(e.target.value)}
              placeholder="e.g. 00:14:22:XX:XX:XX"
              className="w-full text-sm px-3 py-2 font-mono bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
            />
          </div>
        </div>

        {/* Hostname */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.hostnameLabel}
          </label>
          <input
            type="text"
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            placeholder="e.g. openwrt-lan-gw"
            className="w-full text-sm px-3 py-2 font-mono bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
          />
        </div>

        {/* Interfaces List */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-nd-text-secondary">
              {top.deviceInterfaces}
            </label>
            <button
              type="button"
              onClick={handleAddInterface}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {top.addPortBtn}
            </button>
          </div>

          <div className="max-h-36 overflow-y-auto space-y-2 pe-1">
            {interfaces.map((iface, index) => (
              <div
                key={iface.id}
                className="flex items-center gap-2 p-2 bg-nd-bg-secondary border border-nd-border rounded-lg text-xs"
              >
                <input
                  type="text"
                  value={iface.name}
                  onChange={(e) => {
                    const newName = e.target.value;
                    setInterfaces((prev) =>
                      prev.map((item, idx) => (idx === index ? { ...item, name: newName } : item)),
                    );
                  }}
                  className="w-28 px-2 py-1 bg-nd-surface border border-nd-border-dark rounded font-mono"
                  placeholder={top.portNamePlaceholder}
                />
                <select
                  value={iface.type}
                  onChange={(e) => {
                    const newType = e.target.value as InterfaceMediumType;
                    setInterfaces((prev) =>
                      prev.map((item, idx) => (idx === index ? { ...item, type: newType } : item)),
                    );
                  }}
                  className="px-2 py-1 bg-nd-surface border border-nd-border-dark rounded text-xs"
                >
                  <option value="ethernet">{top.mediumEthernet}</option>
                  <option value="wifi-2.4g">Wi-Fi 2.4 GHz</option>
                  <option value="wifi-5g">Wi-Fi 5 GHz</option>
                  <option value="wifi-6g">Wi-Fi 6 GHz</option>
                  <option value="sfp">{top.mediumFiber}</option>
                </select>
                <input
                  type="number"
                  value={iface.speedMbps ?? 1000}
                  onChange={(e) => {
                    const speed = parseInt(e.target.value, 10) || 1000;
                    setInterfaces((prev) =>
                      prev.map((item, idx) => (idx === index ? { ...item, speedMbps: speed } : item)),
                    );
                  }}
                  className="w-20 px-2 py-1 bg-nd-surface border border-nd-border-dark rounded font-mono text-center"
                  placeholder="Mbps"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveInterface(iface.id)}
                  className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.notes}
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={top.notesFormPlaceholder}
            className="w-full text-xs p-2.5 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
          />
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t border-nd-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            {top.cancel}
          </Button>
          <Button type="submit" variant="primary">
            {top.saveChanges}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
