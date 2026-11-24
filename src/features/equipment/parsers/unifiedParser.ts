/**
 * NetDetect Unified Router Configuration Parser
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Provides format autodetection, input size bounding, and safe static dispatch
 * to format-specific tokenizers inside the Web Worker boundary.
 */

import {
  CONFIG_PARSER_LIMITS,
  type SupportedConfigFormat,
  type SanitizedConfigResult,
} from '../types/parser.ts';
import { parseOpenWrtUci } from './uciParser.ts';
import { parseDhcpCsv } from './dhcpCsvParser.ts';
import { parseDhcpJson } from './dhcpJsonParser.ts';

/**
 * Autodetects the configuration format from file content.
 */
export function detectFormat(content: string, fileName?: string): 'openwrt-uci' | 'dhcp-csv' | 'dhcp-json' | null {
  const trimmed = content.trim();

  // 1. JSON check
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    return 'dhcp-json';
  }

  // 2. OpenWrt UCI check
  if (
    trimmed.includes('package ') ||
    (trimmed.includes('config ') && (trimmed.includes('option ') || trimmed.includes('list ')))
  ) {
    return 'openwrt-uci';
  }

  // 3. CSV / TSV check
  const firstLine = (trimmed.split(/\r?\n/)[0] || '').toLowerCase();
  if (
    (firstLine.includes(',') || firstLine.includes(';') || firstLine.includes('\t')) &&
    (firstLine.includes('ip') || firstLine.includes('mac') || firstLine.includes('host') || firstLine.includes('lease'))
  ) {
    return 'dhcp-csv';
  }

  // 4. Fallback filename extension check
  if (fileName) {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.json')) return 'dhcp-json';
    if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv')) return 'dhcp-csv';
    if (lowerName.endsWith('.uci') || lowerName.includes('config')) return 'openwrt-uci';
  }

  return null;
}

/**
 * Parses router configuration or DHCP lease exports with strict size limits and privacy protection.
 */
export function parseRouterConfig(
  content: string,
  requestedFormat: SupportedConfigFormat = 'auto-detect',
  fileName?: string
): SanitizedConfigResult {
  // Defense-in-depth: Enforce 256 KB hard limit inside the Worker
  const byteLength = new TextEncoder().encode(content).length;
  if (byteLength > CONFIG_PARSER_LIMITS.MAX_FILE_SIZE_BYTES) {
    return {
      format: 'openwrt-uci',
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
          code: 'FILE_SIZE_LIMIT_EXCEEDED',
          message: `File size (${(byteLength / 1024).toFixed(1)} KB) exceeds the strict 256 KB safety limit.`,
        },
      ],
      parsedAt: new Date().toISOString(),
    };
  }

  if (!content || content.trim().length === 0) {
    return {
      format: 'openwrt-uci',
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
          code: 'MALFORMED_RECORD',
          message: 'The uploaded configuration file is empty.',
        },
      ],
      parsedAt: new Date().toISOString(),
    };
  }

  const resolvedFormat =
    requestedFormat === 'auto-detect' ? detectFormat(content, fileName) : requestedFormat;

  if (!resolvedFormat) {
    return {
      format: 'openwrt-uci',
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
          message:
            'Unsupported file format. Please upload an OpenWrt UCI export or a standard CSV/JSON DHCP lease table.',
        },
      ],
      parsedAt: new Date().toISOString(),
    };
  }

  switch (resolvedFormat) {
    case 'openwrt-uci':
      return parseOpenWrtUci(content);
    case 'dhcp-csv':
      return parseDhcpCsv(content);
    case 'dhcp-json':
      return parseDhcpJson(content);
  }
}
