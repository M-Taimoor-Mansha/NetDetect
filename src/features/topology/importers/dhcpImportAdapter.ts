/**
 * NetDetect DHCP Lease Import Adapter
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Converts sanitized DHCP leases (CSV/JSON from Stage 3.3) into Review-Before-Add staging candidates.
 * Enforces explicit uncertainty, preserves masked MACs, and strictly never assigns online status.
 */

import type { SanitizedDhcpLease } from '../../equipment/types/parser.ts';
import type { StagingCandidate } from '../types/importStaging.ts';
import type { DeviceEvidenceState, NetworkDeviceCategory } from '../types/inventory.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';

/**
 * Infers an initial network device category from sanitized hostname hints.
 */
export function inferCategoryFromHostname(hostname: string | null | undefined): NetworkDeviceCategory {
  if (!hostname) return 'other';
  const lower = hostname.toLowerCase();

  if (/tv|roku|chromecast|appletv|firetv|sonos|alexa|echo|nest|bulb|camera|smart|plug|switch/i.test(lower)) {
    return 'iot-smart-home';
  }
  if (/printer|canon|epson|brother|laserjet|deskjet/i.test(lower)) {
    return 'printer';
  }
  if (/macbook|thinkpad|laptop|desktop|surface|dell-xps|pc|workstation/i.test(lower)) {
    return 'computer';
  }
  if (/iphone|pixel|galaxy|android|phone|ipad|tablet/i.test(lower)) {
    return 'mobile';
  }
  if (/nas|synology|qnap|truenas|storage/i.test(lower)) {
    return 'nas';
  }
  if (/server|pi|raspberry|proxmox|unraid|esxi|node/i.test(lower)) {
    return 'server';
  }
  if (/ap|accesspoint|eero|unifi|orbi|mesh/i.test(lower)) {
    return 'access-point';
  }
  if (/router|gateway|gateway/i.test(lower)) {
    return 'router';
  }
  return 'other';
}

/**
 * Determines whether a DHCP lease expiry string represents an active or expired window.
 */
export function evaluateLeaseExpiryState(leaseExpiry: string | null | undefined): DeviceEvidenceState {
  if (!leaseExpiry) {
    return 'lease-recorded-active'; // Default active lease window if unspecified
  }

  // Handle epoch seconds vs ISO string
  const trimmed = leaseExpiry.trim();
  const expiryTimeMs = /^\d+$/.test(trimmed)
    ? Number(trimmed) * 1000
    : Date.parse(trimmed);

  if (isNaN(expiryTimeMs)) {
    return 'lease-recorded-active';
  }

  return expiryTimeMs < Date.now() ? 'lease-recorded-expired' : 'lease-recorded-active';
}

/**
 * Adapts an array of Stage 3.3 SanitizedDhcpLease records into StagingCandidate entries.
 */
export function adaptDhcpLeasesToCandidates(
  leases: SanitizedDhcpLease[],
  sourceFormat: 'dhcp-csv' | 'dhcp-json' = 'dhcp-csv',
  sourceFilename?: string
): StagingCandidate[] {
  return leases.map((lease, index) => {
    const candidateId = `cand_dhcp_${index}_${Date.now()}`;
    const evidenceState = evaluateLeaseExpiryState(lease.leaseExpiry);
    const category = inferCategoryFromHostname(lease.hostname);

    const displayName = lease.hostname && lease.hostname.trim().length > 0
      ? lease.hostname.trim()
      : `Host ${lease.ip}`;

    const proposedDevice = createInventoryDevice({
      name: displayName,
      category,
      isGateway: false,
      evidenceState,
      provenance: {
        source: 'imported-dhcp',
        confidence: 'unverified',
        sourceFilename,
        sourceRecordId: `lease_${index}`,
        caveat: 'Passive DHCP lease entry. Physical connection and current online presence are unverified.',
      },
      primaryIp: lease.ip,
      maskedMac: lease.maskedMac,
      macVendorOUI: lease.macVendorOUI,
      hostname: lease.hostname,
      hostnameIsUncertain: true, // Always true for DHCP leases
      leaseExpiry: lease.leaseExpiry,
      interfaces: [
        {
          id: `if_dhcp_${index}`,
          name: 'DHCP Client Interface',
          type: 'ethernet',
          ipAddress: lease.ip,
          macAddress: lease.maskedMac,
        },
      ],
    });

    return {
      candidateId,
      proposedDevice,
      sourceFormat,
      evidenceState,
      hostnameUncertain: true,
      sourceDetails: `DHCP lease record #${index + 1} (${lease.ip})`,
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };
  });
}
