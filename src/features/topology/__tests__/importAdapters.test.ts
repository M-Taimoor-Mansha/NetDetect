/**
 * NetDetect Import Adapters Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. OpenWrt UCI configuration adapter extracts Gateway Router, interfaces, radios
 * 2. DHCP lease adapter converts leases, assigns active vs expired windows
 * 3. Hostname uncertainty is preserved (hostnameIsUncertain: true)
 * 4. Category inference from hostname hints
 * 5. Passive DHCP leases are strictly never assigned currently-online status
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { adaptDhcpLeasesToCandidates } from '../importers/dhcpImportAdapter.ts';
import { adaptOpenWrtConfigToCandidates } from '../importers/configImportAdapter.ts';
import type { SanitizedDhcpLease, SanitizedConfigResult } from '../../equipment/types/parser.ts';

describe('Stage 3.5 CP2: Import Adapters (UCI & DHCP)', () => {
  it('converts DHCP leases into staging candidates with uncertainty preserved', () => {
    const futureExpiry = new Date(Date.now() + 86400000).toISOString();
    const pastExpiry = new Date(Date.now() - 86400000).toISOString();

    const leases: SanitizedDhcpLease[] = [
      {
        ip: '192.168.1.101',
        maskedMac: '00:14:22:XX:XX:XX',
        macVendorOUI: '00:14:22',
        hostname: 'LivingRoom-TV',
        hostnameIsUncertain: true,
        leaseExpiry: futureExpiry,
      },
      {
        ip: '192.168.1.102',
        maskedMac: 'AA:BB:CC:XX:XX:XX',
        macVendorOUI: 'AA:BB:CC',
        hostname: 'Old-Printer',
        hostnameIsUncertain: true,
        leaseExpiry: pastExpiry, // Expired lease
      },
    ];

    const candidates = adaptDhcpLeasesToCandidates(leases, 'dhcp-csv', 'leases.csv');

    assert.equal(candidates.length, 2);

    // Active lease
    const c1 = candidates[0];
    assert.equal(c1.proposedDevice.name, 'LivingRoom-TV');
    assert.equal(c1.proposedDevice.category, 'iot-smart-home');
    assert.equal(c1.proposedDevice.evidenceState, 'lease-recorded-active');
    assert.equal(c1.proposedDevice.network.hostnameIsUncertain, true);

    // Expired lease
    const c2 = candidates[1];
    assert.equal(c2.proposedDevice.name, 'Old-Printer');
    assert.equal(c2.proposedDevice.category, 'printer');
    assert.equal(c2.proposedDevice.evidenceState, 'lease-recorded-expired');
    assert.equal(c2.proposedDevice.network.hostnameIsUncertain, true);
  });

  it('converts OpenWrt UCI configuration into a Gateway Router candidate and interfaces', () => {
    const configResult: SanitizedConfigResult = {
      format: 'openwrt-uci',
      parserVersion: '1.0.0',
      success: true,
      summary: {
        detectedInterfacesCount: 2,
        detectedWirelessCount: 1,
        detectedDhcpLeasesCount: 1,
        redactedSecretsCount: 1,
        sqmDetected: true,
        wanType: 'dhcp',
      },
      interfaces: [
        {
          name: 'lan',
          protocol: 'static',
          device: 'br-lan',
          ipAddress: '192.168.1.1',
          netmask: '255.255.255.0',
          isWan: false,
          isLan: true,
        },
        {
          name: 'wan',
          protocol: 'dhcp',
          device: 'eth1',
          ipAddress: null,
          netmask: null,
          isWan: true,
          isLan: false,
        },
      ],
      wireless: [
        {
          device: 'radio0',
          band: '5GHz',
          channelWidthMhz: 80,
          channel: 36,
          ssid: 'HomeFiber-5G',
          encryption: 'sae',
          mode: 'ap',
        },
      ],
      sqm: {
        enabled: true,
        qdisc: 'cake',
        downloadSpeedKbps: 400000,
        uploadSpeedKbps: 40000,
        interface: 'eth1',
      },
      dhcpLeases: [
        {
          ip: '192.168.1.150',
          maskedMac: 'B8:27:EB:XX:XX:XX',
          macVendorOUI: 'B8:27:EB',
          hostname: 'HomeAssistant-Pi',
          hostnameIsUncertain: true,
          leaseExpiry: null,
        },
      ],
      warnings: [],
      parsedAt: new Date().toISOString(),
    };

    const candidates = adaptOpenWrtConfigToCandidates(configResult, 'network.uci');

    // Should create 1 Router/Gateway candidate + 1 DHCP lease candidate
    assert.equal(candidates.length, 2);

    const routerCand = candidates[0];
    assert.equal(routerCand.proposedDevice.isGateway, true);
    assert.equal(routerCand.proposedDevice.category, 'router');
    assert.equal(routerCand.proposedDevice.evidenceState, 'inferred-gateway');
    assert.equal(routerCand.proposedDevice.network.primaryIp, '192.168.1.1');
    assert.equal(routerCand.proposedDevice.interfaces.length, 3); // 2 wired interfaces + 1 radio

    const clientCand = candidates[1];
    assert.equal(clientCand.proposedDevice.name, 'HomeAssistant-Pi');
    assert.equal(clientCand.proposedDevice.category, 'server');
  });
});
