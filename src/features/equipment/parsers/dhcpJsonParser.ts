/**
 * NetDetect Generic DHCP Leases JSON Parser
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Implements bounded native JSON parsing for DHCP lease tables
 * with structural validation, MAC masking, IP validation, and strict property extraction.
 */

import {
  CONFIG_PARSER_LIMITS,
  type SanitizedConfigResult,
  type SanitizedDhcpLease,
  type ParserWarning,
} from '../types/parser.ts';
import {
  maskMacAddress,
  validateIpAddress,
  sanitizeHostname,
} from './sanitizers.ts';

export function parseDhcpJson(content: string): SanitizedConfigResult {
  const warnings: ParserWarning[] = [];
  const trimmed = content.trim();

  if (!trimmed) {
    return {
      format: 'dhcp-json',
      parserVersion: '1.0.0',
      success: false,
      summary: {
        detectedInterfacesCount: 0,
        detectedWirelessCount: 0,
        detectedDhcpLeasesCount: 0,
        redactedSecretsCount: 0,
        sqmDetected: false,
        wanType: null,
      },
      interfaces: [],
      wireless: [],
      sqm: null,
      dhcpLeases: [],
      warnings: [{ code: 'MALFORMED_RECORD', message: 'JSON input is empty.' }],
      parsedAt: new Date().toISOString(),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      format: 'dhcp-json',
      parserVersion: '1.0.0',
      success: false,
      summary: {
        detectedInterfacesCount: 0,
        detectedWirelessCount: 0,
        detectedDhcpLeasesCount: 0,
        redactedSecretsCount: 0,
        sqmDetected: false,
        wanType: null,
      },
      interfaces: [],
      wireless: [],
      sqm: null,
      dhcpLeases: [],
      warnings: [{ code: 'MALFORMED_RECORD', message: 'File is not valid JSON syntax.' }],
      parsedAt: new Date().toISOString(),
    };
  }

  // Determine array of lease objects
  let rawLeases: unknown[] = [];
  if (Array.isArray(parsed)) {
    rawLeases = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.leases)) {
      rawLeases = obj.leases;
    } else if (Array.isArray(obj.data)) {
      rawLeases = obj.data;
    } else if (Array.isArray(obj.dhcp_leases)) {
      rawLeases = obj.dhcp_leases;
    } else {
      // Check if it's a map of IP -> lease or MAC -> lease
      const values = Object.values(obj);
      if (values.length > 0 && typeof values[0] === 'object' && values[0] !== null) {
        rawLeases = values;
      } else {
        return {
          format: 'dhcp-json',
          parserVersion: '1.0.0',
          success: false,
          summary: {
            detectedInterfacesCount: 0,
            detectedWirelessCount: 0,
            detectedDhcpLeasesCount: 0,
            redactedSecretsCount: 0,
            sqmDetected: false,
            wanType: null,
          },
          interfaces: [],
          wireless: [],
          sqm: null,
          dhcpLeases: [],
          warnings: [
            {
              code: 'UNSUPPORTED_FORMAT',
              message: 'JSON structure does not contain a recognized lease array or object map.',
            },
          ],
          parsedAt: new Date().toISOString(),
        };
      }
    }
  }

  const dhcpLeases: SanitizedDhcpLease[] = [];
  let invalidMacCount = 0;
  let invalidIpCount = 0;

  const totalToProcess = Math.min(rawLeases.length, CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS);

  if (rawLeases.length > CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS) {
    warnings.push({
      code: 'RECORD_LIMIT_REACHED',
      message: `JSON contains ${rawLeases.length} lease items; capped to maximum ${CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS} records.`,
    });
  }

  for (let i = 0; i < totalToProcess; i++) {
    const item = rawLeases[i];
    if (!item || typeof item !== 'object') continue;

    const record = item as Record<string, unknown>;

    // Case-insensitive / alternative key lookups
    const rawIp =
      (record.ip ||
        record.ip_address ||
        record.ipAddress ||
        record.address ||
        record.client_ip) as string | undefined;

    const rawMac =
      (record.mac ||
        record.mac_address ||
        record.macAddress ||
        record.hardware_address ||
        record.hw_address) as string | undefined;

    const rawHost =
      (record.hostname ||
        record.host_name ||
        record.name ||
        record.client_name ||
        record.deviceName) as string | undefined;

    const rawExpiry =
      (record.expires ||
        record.expiry ||
        record.lease_end ||
        record.leaseTime ||
        record.expiration) as string | number | undefined;

    const masked = maskMacAddress(typeof rawMac === 'string' ? rawMac : null);
    if (rawMac && !masked.valid) {
      invalidMacCount++;
    }

    const validIp = validateIpAddress(typeof rawIp === 'string' ? rawIp : null);
    if (rawIp && !validIp) {
      invalidIpCount++;
    }

    const hostname = sanitizeHostname(typeof rawHost === 'string' ? rawHost : null);

    if (validIp || masked.valid) {
      dhcpLeases.push({
        ip: validIp || '0.0.0.0',
        maskedMac: masked.maskedMac,
        fullMaskedMac: masked.fullMaskedMac,
        macVendorOUI: masked.oui,
        hostname,
        hostnameIsUncertain: true,
        leaseExpiry: rawExpiry !== undefined && rawExpiry !== null ? String(rawExpiry).slice(0, 32) : null,
      });
    }
  }

  if (invalidMacCount > 0) {
    warnings.push({
      code: 'INVALID_MAC_ADDRESS',
      message: `${invalidMacCount} record(s) contained malformed MAC addresses.`,
      count: invalidMacCount,
    });
  }
  if (invalidIpCount > 0) {
    warnings.push({
      code: 'INVALID_IP_ADDRESS',
      message: `${invalidIpCount} record(s) contained invalid IP addresses.`,
      count: invalidIpCount,
    });
  }

  return {
    format: 'dhcp-json',
    parserVersion: '1.0.0',
    success: true,
    summary: {
      detectedInterfacesCount: 0,
      detectedWirelessCount: 0,
      detectedDhcpLeasesCount: dhcpLeases.length,
      redactedSecretsCount: 0,
      sqmDetected: false,
      wanType: null,
    },
    interfaces: [],
    wireless: [],
    sqm: null,
    dhcpLeases,
    warnings,
    parsedAt: new Date().toISOString(),
  };
}

