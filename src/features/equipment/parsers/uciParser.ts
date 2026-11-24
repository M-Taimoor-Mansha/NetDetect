/**
 * NetDetect OpenWrt UCI Configuration Parser
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Implements a bounded, non-executing, line-based tokenizer for OpenWrt UCI
 * configuration exports with automatic credential redaction and MAC masking.
 */

import {
  CONFIG_PARSER_LIMITS,
  type SanitizedConfigResult,
  type SanitizedNetworkInterface,
  type SanitizedWirelessInterface,
  type SanitizedSqmConfig,
  type SanitizedDhcpLease,
  type ParserWarning,
} from '../types/parser.ts';
import {
  isSensitiveKey,
  maskMacAddress,
  validateIpAddress,
  sanitizeHostname,
} from './sanitizers.ts';

interface RawUciSection {
  type: string;
  name: string;
  options: Record<string, string>;
  lists: Record<string, string[]>;
}

/**
 * Strips enclosing single or double quotes and handles basic escape characters.
 */
function unquoteUciValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).replace(/\\'/g, "'").replace(/\\"/g, '"');
  }
  return trimmed;
}

export function parseOpenWrtUci(content: string): SanitizedConfigResult {
  const warnings: ParserWarning[] = [];
  let redactedSecretsCount = 0;

  const lines = content.split(/\r?\n/);
  const totalLinesToProcess = Math.min(lines.length, CONFIG_PARSER_LIMITS.MAX_TOTAL_LINES);

  if (lines.length > CONFIG_PARSER_LIMITS.MAX_TOTAL_LINES) {
    warnings.push({
      code: 'TRUNCATED_INPUT',
      message: `File exceeds maximum line limit (${CONFIG_PARSER_LIMITS.MAX_TOTAL_LINES} lines); subsequent lines were skipped.`,
    });
  }

  const sections: RawUciSection[] = [];
  let currentSection: RawUciSection | null = null;
  let sectionIndex = 0;

  for (let i = 0; i < totalLinesToProcess; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Ignore comments (#, ;, //) and empty lines
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';') || trimmed.startsWith('//')) {
      continue;
    }

    // Ignore package declarations
    if (trimmed.startsWith('package ')) {
      continue;
    }

    // Section declaration: config <type> ['<name>']
    if (trimmed.startsWith('config ')) {
      const match = trimmed.match(/^config\s+([a-zA-Z0-9_-]+)(?:\s+(.+))?$/);
      if (match) {
        const type = match[1];
        const rawName = match[2] ? unquoteUciValue(match[2]) : `anonymous_${sectionIndex++}`;
        currentSection = {
          type,
          name: rawName,
          options: {},
          lists: {},
        };
        sections.push(currentSection);
      }
      continue;
    }

    // Option declaration: option <key> '<val>'
    if (trimmed.startsWith('option ') && currentSection) {
      const match = trimmed.match(/^option\s+([a-zA-Z0-9_.-]+)\s+(.+)$/);
      if (match) {
        const key = match[1];
        const val = unquoteUciValue(match[2]);

        // Secret Redaction: Discard sensitive values immediately!
        if (isSensitiveKey(key)) {
          redactedSecretsCount++;
        } else {
          // Store bounded length only
          currentSection.options[key] = val.slice(0, CONFIG_PARSER_LIMITS.MAX_FIELD_LENGTH);
        }
      }
      continue;
    }

    // List declaration: list <key> '<val>'
    if (trimmed.startsWith('list ') && currentSection) {
      const match = trimmed.match(/^list\s+([a-zA-Z0-9_.-]+)\s+(.+)$/);
      if (match) {
        const key = match[1];
        const val = unquoteUciValue(match[2]);

        // Secret Redaction
        if (isSensitiveKey(key)) {
          redactedSecretsCount++;
        } else {
          if (!currentSection.lists[key]) {
            currentSection.lists[key] = [];
          }
          currentSection.lists[key].push(val.slice(0, CONFIG_PARSER_LIMITS.MAX_FIELD_LENGTH));
        }
      }
      continue;
    }
  }

  if (redactedSecretsCount > 0) {
    warnings.push({
      code: 'CREDENTIALS_REDACTED',
      message: `${redactedSecretsCount} sensitive credential field(s) were redacted in-memory and discarded.`,
      count: redactedSecretsCount,
    });
  }

  // --------------------------------------------------------------------------
  // Normalize Extracted Sections
  // --------------------------------------------------------------------------
  const interfaces: SanitizedNetworkInterface[] = [];
  const dhcpLeases: SanitizedDhcpLease[] = [];
  let sqmConfig: SanitizedSqmConfig | null = null;

  // Track Wi-Fi devices and ifaces
  const wifiDevices: Record<string, { band: '2.4GHz' | '5GHz' | '6GHz' | 'unknown'; channelWidthMhz: number | null; channel: number | null }> = {};
  const rawWifiIfaces: Array<{ device: string; ssid: string | null; encryption: string | null; mode: string | null }> = [];

  for (const sec of sections) {
    // 1. Network Interface
    if (sec.type === 'interface') {
      const name = sec.name.toLowerCase();
      const proto = sec.options['proto'] || null;
      const device = sec.options['device'] || null;
      const rawIp = sec.options['ipaddr'] || null;
      const validIp = validateIpAddress(rawIp);
      const netmask = sec.options['netmask'] || null;

      const isWan = name.includes('wan') || proto === 'dhcp' || proto === 'pppoe';
      const isLan = name.includes('lan');

      interfaces.push({
        name: sec.name,
        protocol: proto,
        device,
        ipAddress: validIp,
        netmask,
        isWan,
        isLan,
      });
    }

    // 2. Wi-Fi Device (radio)
    if (sec.type === 'wifi-device') {
      const bandOpt = sec.options['band'] || '';
      let band: '2.4GHz' | '5GHz' | '6GHz' | 'unknown' = 'unknown';
      if (bandOpt === '2g' || bandOpt === '2.4g') band = '2.4GHz';
      else if (bandOpt === '5g') band = '5GHz';
      else if (bandOpt === '6g') band = '6GHz';

      const htmode = sec.options['htmode'] || '';
      let width: number | null = null;
      const widthMatch = htmode.match(/(?:HT|VHT|HE|EHT)?(\d{2,3})/i);
      if (widthMatch) {
        width = Number(widthMatch[1]);
      }

      const channel = sec.options['channel'] ? Number(sec.options['channel']) : null;

      wifiDevices[sec.name] = {
        band,
        channelWidthMhz: Number.isFinite(width) ? width : null,
        channel: Number.isFinite(channel) ? channel : null,
      };
    }

    // 3. Wi-Fi Iface
    if (sec.type === 'wifi-iface') {
      const devName = sec.options['device'] || 'unknown';
      const ssid = sec.options['ssid'] || null;
      const encryption = sec.options['encryption'] || null;
      const mode = sec.options['mode'] || null;

      rawWifiIfaces.push({
        device: devName,
        ssid,
        encryption,
        mode,
      });
    }

    // 4. SQM Configuration
    if (sec.type === 'queue' || sec.type === 'sqm') {
      const enabled = sec.options['enabled'] === '1';
      const qdiscRaw = (sec.options['qdisc'] || '').toLowerCase();
      let qdisc: 'cake' | 'fq_codel' | 'pie' | 'unknown' | null = null;
      if (qdiscRaw === 'cake') qdisc = 'cake';
      else if (qdiscRaw.includes('fq_codel') || qdiscRaw === 'codel') qdisc = 'fq_codel';
      else if (qdiscRaw === 'pie') qdisc = 'pie';
      else if (qdiscRaw) qdisc = 'unknown';

      const down = sec.options['download'] ? Number(sec.options['download']) : null;
      const up = sec.options['upload'] ? Number(sec.options['upload']) : null;

      sqmConfig = {
        enabled,
        qdisc,
        downloadSpeedKbps: Number.isFinite(down) ? down : null,
        uploadSpeedKbps: Number.isFinite(up) ? up : null,
        interface: sec.options['interface'] || null,
      };
    }

    // 5. Static DHCP Leases in UCI
    if (sec.type === 'host') {
      const rawMac = sec.options['mac'] || null;
      const rawIp = sec.options['ip'] || null;
      const rawName = sec.options['name'] || sec.options['hostname'] || null;

      const masked = maskMacAddress(rawMac);
      const validIp = validateIpAddress(rawIp);
      const hostname = sanitizeHostname(rawName);

      if (validIp || masked.valid) {
        dhcpLeases.push({
          ip: validIp || '0.0.0.0',
          maskedMac: masked.maskedMac,
          fullMaskedMac: masked.fullMaskedMac,
          macVendorOUI: masked.oui,
          hostname,
          hostnameIsUncertain: true,
          leaseExpiry: null,
        });
      }
    }
  }

  // Combine Wi-Fi devices and ifaces
  const wireless: SanitizedWirelessInterface[] = rawWifiIfaces.map((iface) => {
    const parentDev = wifiDevices[iface.device] || { band: 'unknown', channelWidthMhz: null, channel: null };
    return {
      device: iface.device,
      band: parentDev.band,
      channelWidthMhz: parentDev.channelWidthMhz,
      channel: parentDev.channel,
      ssid: iface.ssid ? sanitizeHostname(iface.ssid) : null,
      encryption: iface.encryption,
      mode: iface.mode,
    };
  });

  const wanInterface = interfaces.find((i) => i.isWan);

  return {
    format: 'openwrt-uci',
    parserVersion: '1.0.0',
    success: true,
    summary: {
      detectedInterfacesCount: interfaces.length,
      detectedWirelessCount: wireless.length,
      detectedDhcpLeasesCount: dhcpLeases.length,
      redactedSecretsCount,
      sqmDetected: sqmConfig !== null && sqmConfig.enabled,
      wanType: wanInterface ? wanInterface.protocol : null,
    },
    interfaces,
    wireless,
    sqm: sqmConfig,
    dhcpLeases,
    warnings,
    parsedAt: new Date().toISOString(),
  };
}

