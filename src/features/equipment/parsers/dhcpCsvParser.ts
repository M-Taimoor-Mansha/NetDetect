/**
 * NetDetect Generic DHCP Leases CSV Parser
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Implements an RFC 4180-compliant tokenizer for CSV DHCP lease exports
 * with delimiter autodetection, MAC masking, IP validation, and resource limits.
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

/**
 * Tokenizes a CSV/TSV string into rows and columns adhering to RFC 4180.
 * Safely handles quotes, commas within quotes, escaped quotes (""), and varied line endings.
 */
function tokenizeCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;
  let i = 0;

  const len = text.length;

  while (i < len) {
    const char = text[i];

    if (insideQuotes) {
      if (char === '"') {
        // Escaped quote: ""
        if (i + 1 < len && text[i + 1] === '"') {
          currentField += '"';
          i += 2;
          continue;
        } else {
          insideQuotes = false;
          i++;
          continue;
        }
      } else {
        currentField += char;
        i++;
        continue;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
        i++;
        continue;
      } else if (char === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
        i++;
        continue;
      } else if (char === '\r') {
        if (i + 1 < len && text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField.trim());
        if (currentRow.some((f) => f.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
        continue;
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((f) => f.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
        continue;
      } else {
        currentField += char;
        i++;
      }
    }
  }

  // Push remaining field
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Autodetects the most likely delimiter (comma, semicolon, or tab) based on header line.
 */
function detectDelimiter(firstLine: string): string {
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  if (tabCount > commaCount && tabCount > semiCount) return '\t';
  if (semiCount > commaCount && semiCount > tabCount) return ';';
  return ',';
}

export function parseDhcpCsv(content: string): SanitizedConfigResult {
  const warnings: ParserWarning[] = [];
  const trimmed = content.trim();

  if (!trimmed) {
    return {
      format: 'dhcp-csv',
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
      warnings: [{ code: 'MALFORMED_RECORD', message: 'CSV file is empty or contains only whitespace.' }],
      parsedAt: new Date().toISOString(),
    };
  }

  const contentLines = trimmed.split(/\r?\n/).filter((l) => !l.trim().startsWith('#') && l.trim().length > 0);
  const firstLine = contentLines[0] || '';
  const delimiter = detectDelimiter(firstLine);
  const rawRows = tokenizeCsv(trimmed, delimiter);
  const rows = rawRows.filter((r) => r.length > 0 && !(r[0] && r[0].startsWith('#')));

  if (rows.length < 2) {
    return {
      format: 'dhcp-csv',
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
        { code: 'MALFORMED_RECORD', message: 'CSV file must contain a header row and at least one data row.' },
      ],
      parsedAt: new Date().toISOString(),
    };
  }

  // Header normalization
  const headerRow = rows[0].map((h) => h.toLowerCase().replace(/[\s_-]+/g, ''));
  let ipIdx = -1;
  let macIdx = -1;
  let hostIdx = -1;
  let expiryIdx = -1;

  for (let idx = 0; idx < headerRow.length; idx++) {
    const col = headerRow[idx];
    if (['ip', 'ipaddress', 'address', 'clientip', 'ipv4', 'ipv6'].includes(col)) ipIdx = idx;
    else if (['mac', 'macaddress', 'hardwareaddress', 'hwaddress', 'ethernet'].includes(col)) macIdx = idx;
    else if (['hostname', 'host', 'name', 'clientname', 'devicename'].includes(col)) hostIdx = idx;
    else if (['expires', 'expiry', 'expiration', 'leasetime', 'leaseend', 'end'].includes(col)) expiryIdx = idx;
  }

  if (ipIdx === -1 && macIdx === -1) {
    return {
      format: 'dhcp-csv',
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
          message: 'CSV headers do not contain recognizable IP or MAC address columns.',
        },
      ],
      parsedAt: new Date().toISOString(),
    };
  }

  const dhcpLeases: SanitizedDhcpLease[] = [];
  let invalidMacCount = 0;
  let invalidIpCount = 0;

  const dataRows = rows.slice(1);
  const totalRowsToProcess = Math.min(dataRows.length, CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS);

  if (dataRows.length > CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS) {
    warnings.push({
      code: 'RECORD_LIMIT_REACHED',
      message: `CSV contains ${dataRows.length} rows; capped to maximum ${CONFIG_PARSER_LIMITS.MAX_LEASE_RECORDS} records for safe memory limits.`,
    });
  }

  for (let i = 0; i < totalRowsToProcess; i++) {
    const row = dataRows[i];
    const rawIp = ipIdx >= 0 && ipIdx < row.length ? row[ipIdx] : null;
    const rawMac = macIdx >= 0 && macIdx < row.length ? row[macIdx] : null;
    const rawHost = hostIdx >= 0 && hostIdx < row.length ? row[hostIdx] : null;
    const rawExpiry = expiryIdx >= 0 && expiryIdx < row.length ? row[expiryIdx] : null;

    const masked = maskMacAddress(rawMac);
    if (rawMac && !masked.valid) {
      invalidMacCount++;
    }

    const validIp = validateIpAddress(rawIp);
    if (rawIp && !validIp) {
      invalidIpCount++;
    }

    const hostname = sanitizeHostname(rawHost);

    // Only include record if it has at least valid IP or valid MAC
    if (validIp || masked.valid) {
      dhcpLeases.push({
        ip: validIp || '0.0.0.0',
        maskedMac: masked.maskedMac,
        fullMaskedMac: masked.fullMaskedMac,
        macVendorOUI: masked.oui,
        hostname,
        hostnameIsUncertain: true,
        leaseExpiry: rawExpiry ? rawExpiry.slice(0, 32) : null,
      });
    }
  }

  if (invalidMacCount > 0) {
    warnings.push({
      code: 'INVALID_MAC_ADDRESS',
      message: `${invalidMacCount} row(s) contained malformed MAC addresses that were replaced with masked placeholders.`,
      count: invalidMacCount,
    });
  }
  if (invalidIpCount > 0) {
    warnings.push({
      code: 'INVALID_IP_ADDRESS',
      message: `${invalidIpCount} row(s) contained invalid IP addresses.`,
      count: invalidIpCount,
    });
  }

  return {
    format: 'dhcp-csv',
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

