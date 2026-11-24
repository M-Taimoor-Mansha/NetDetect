/**
 * NetDetect Provenance Tracker
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Formats user-facing provenance explanations and evidence ratings.
 */

import type { DataProvenance, ConfidenceLevel, ProvenanceSource } from '../types/provenance.ts';
import type { DeviceEvidenceState } from '../types/inventory.ts';

export function formatProvenanceExplanation(provenance: DataProvenance): string {
  const sourceLabels: Record<ProvenanceSource, string> = {
    manual: 'Manually Entered by User',
    'imported-openwrt': 'Imported from OpenWrt UCI Configuration',
    'imported-dhcp': 'Imported from DHCP Lease Records',
    inferred: 'Inferred from Network Relationships',
  };

  const confidenceLabels: Record<ConfidenceLevel, string> = {
    verified: 'Verified Physical Hardware',
    'user-stated': 'User-Confirmed Information',
    inferred: 'Inferred Observation',
    unverified: 'Unverified Passive Record',
  };

  const base = `${sourceLabels[provenance.source]} (${confidenceLabels[provenance.confidence]})`;
  if (provenance.caveat) {
    return `${base} — ${provenance.caveat}`;
  }
  return base;
}

export function formatEvidenceStateExplanation(evidenceState: DeviceEvidenceState): string {
  switch (evidenceState) {
    case 'user-confirmed':
      return 'Confirmed by user as a known local device.';
    case 'lease-recorded-active':
      return 'Recorded in DHCP leases with active duration. Physical connection and current online status unverified.';
    case 'lease-recorded-expired':
      return 'Recorded in historical DHCP leases (expired). May no longer be present on local network.';
    case 'inferred-gateway':
      return 'Inferred as local network default gateway from router LAN interface configuration.';
  }
}
