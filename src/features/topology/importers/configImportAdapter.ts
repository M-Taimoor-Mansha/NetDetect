/**
 * NetDetect OpenWrt Configuration Import Adapter
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Adapts Stage 3.3 SanitizedConfigResult (from OpenWrt UCI exports) into staging candidates.
 * Extracts the primary gateway/router, interfaces, wireless radios, and embedded DHCP records.
 */

import type { SanitizedConfigResult } from '../../equipment/types/parser.ts';
import type { StagingCandidate } from '../types/importStaging.ts';
import type { DeviceInterface } from '../types/inventory.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import { adaptDhcpLeasesToCandidates } from './dhcpImportAdapter.ts';

/**
 * Adapts an OpenWrt UCI SanitizedConfigResult into StagingCandidate records.
 * Never infers physical cable connections from interface configuration alone.
 */
export function adaptOpenWrtConfigToCandidates(
  config: SanitizedConfigResult,
  sourceFilename?: string
): StagingCandidate[] {
  const candidates: StagingCandidate[] = [];

  // 1. Create the primary OpenWrt Router/Gateway device from interfaces & wireless
  const routerInterfaces: DeviceInterface[] = [];
  let primaryLanIp: string | null = null;
  let primarySubnet: string | null = null;

  for (const iface of config.interfaces) {
    if (iface.isLan && iface.ipAddress && !primaryLanIp) {
      primaryLanIp = iface.ipAddress;
      if (iface.netmask) {
        primarySubnet = `${iface.ipAddress}/${iface.netmask}`;
      }
    }

    routerInterfaces.push({
      id: `if_uci_${iface.name}`,
      name: `${iface.name.toUpperCase()} (${iface.device ?? 'virtual'})`,
      type: iface.isWan ? 'ethernet' : 'ethernet',
      ipAddress: iface.ipAddress,
    });
  }

  // Add wireless radios as interfaces
  for (const [wIdx, wifi] of config.wireless.entries()) {
    const bandType =
      wifi.band === '2.4GHz' ? 'wifi-2.4g' :
      wifi.band === '5GHz' ? 'wifi-5g' :
      wifi.band === '6GHz' ? 'wifi-6g' : 'unknown';

    routerInterfaces.push({
      id: `if_uci_wifi_${wIdx}`,
      name: `${wifi.ssid ?? 'Radio'} (${wifi.band})`,
      type: bandType,
    });
  }

  let routerNotes = 'Imported from OpenWrt UCI configuration.';
  if (config.sqm?.enabled) {
    routerNotes += ` SQM active (${config.sqm.qdisc ?? 'cake'}, Down: ${config.sqm.downloadSpeedKbps ?? '?'}k, Up: ${config.sqm.uploadSpeedKbps ?? '?'}k).`;
  }

  const routerDevice = createInventoryDevice({
    name: 'OpenWrt Gateway Router',
    category: 'router',
    isGateway: true,
    evidenceState: 'inferred-gateway',
    provenance: {
      source: 'imported-openwrt',
      confidence: 'user-stated',
      sourceFilename,
      caveat: 'Extracted from user-provided OpenWrt UCI config. Interface bindings reflect OS config, not verified physical wiring.',
    },
    primaryIp: primaryLanIp,
    subnet: primarySubnet,
    interfaces: routerInterfaces,
    customNotes: routerNotes,
  });

  candidates.push({
    candidateId: `cand_uci_router_${Date.now()}`,
    proposedDevice: routerDevice,
    sourceFormat: 'openwrt-uci',
    evidenceState: 'inferred-gateway',
    hostnameUncertain: false,
    sourceDetails: `OpenWrt Gateway (${config.interfaces.length} interfaces, ${config.wireless.length} radios)`,
    duplicateMatch: null,
    stagingDecision: 'create-new',
    selected: true,
  });

  // 2. Adapt any embedded DHCP leases present in the UCI configuration
  if (config.dhcpLeases.length > 0) {
    const dhcpCandidates = adaptDhcpLeasesToCandidates(config.dhcpLeases, 'dhcp-csv', sourceFilename);
    candidates.push(...dhcpCandidates);
  }

  return candidates;
}
