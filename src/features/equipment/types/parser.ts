/**
 * NetDetect Router Configuration Parser Types
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Defines strictly typed message contracts, sanitized configuration structures,
 * warning representations, and privacy-preserving normalized output interfaces.
 */

export type SupportedConfigFormat =
  | 'openwrt-uci'
  | 'dhcp-csv'
  | 'dhcp-json'
  | 'auto-detect';

export const CONFIG_PARSER_LIMITS = {
  MAX_FILE_SIZE_BYTES: 256 * 1024, // 256 KB hard cap
  MAX_LEASE_RECORDS: 250,          // Maximum DHCP records processed
  MAX_FIELD_LENGTH: 128,           // Maximum string length for hostnames/SSIDs
  MAX_TOTAL_LINES: 5000,           // Maximum line count for UCI/CSV files
  PARSER_TIMEOUT_MS: 8000,         // Worker execution timeout
} as const;

export type ParserWarningCode =
  | 'FILE_SIZE_LIMIT_EXCEEDED'
  | 'UNSUPPORTED_FORMAT'
  | 'UNSUPPORTED_SYNTAX'
  | 'MALFORMED_RECORD'
  | 'INVALID_IP_ADDRESS'
  | 'INVALID_MAC_ADDRESS'
  | 'TRUNCATED_INPUT'
  | 'CREDENTIALS_REDACTED'
  | 'RECORD_LIMIT_REACHED'
  | 'PARTIAL_PARSING';

export interface ParserWarning {
  code: ParserWarningCode;
  message: string;
  count?: number;
}

export interface SanitizedDhcpLease {
  ip: string;
  maskedMac: string;
  fullMaskedMac?: string;
  macVendorOUI: string | null;
  hostname: string | null;
  hostnameIsUncertain: true; // Explicit declaration that hostnames are unverified user/device labels
  leaseExpiry: string | null;
}

export interface SanitizedNetworkInterface {
  name: string;
  protocol: string | null;
  device: string | null;
  ipAddress: string | null;
  netmask: string | null;
  isWan: boolean;
  isLan: boolean;
}

export interface SanitizedWirelessInterface {
  device: string;
  band: '2.4GHz' | '5GHz' | '6GHz' | 'unknown';
  channelWidthMhz: number | null;
  channel: number | null;
  ssid: string | null;
  encryption: string | null; // e.g. "psk2", "sae" — passwords strictly redacted!
  mode: string | null;
}

export interface SanitizedSqmConfig {
  enabled: boolean;
  qdisc: 'cake' | 'fq_codel' | 'pie' | 'unknown' | null;
  downloadSpeedKbps: number | null;
  uploadSpeedKbps: number | null;
  interface: string | null;
}

export interface ConfigParserSummary {
  detectedInterfacesCount: number;
  detectedWirelessCount: number;
  detectedDhcpLeasesCount: number;
  redactedSecretsCount: number;
  sqmDetected: boolean;
  wanType: string | null;
}

export interface SanitizedConfigResult {
  format: 'openwrt-uci' | 'dhcp-csv' | 'dhcp-json';
  parserVersion: string;
  success: boolean;
  summary: ConfigParserSummary;
  interfaces: SanitizedNetworkInterface[];
  wireless: SanitizedWirelessInterface[];
  sqm: SanitizedSqmConfig | null;
  dhcpLeases: SanitizedDhcpLease[];
  warnings: ParserWarning[];
  parsedAt: string; // ISO 8601
}

// ============================================================================
// Worker Communication Message Contracts
// ============================================================================

export type ConfigParserInboundMessage =
  | {
      type: 'PARSE';
      requestId: string;
      content: string;
      format: SupportedConfigFormat;
      fileName?: string;
    }
  | {
      type: 'CANCEL';
      requestId: string;
    };

export type ConfigParserOutboundMessage =
  | {
      type: 'PARSE_SUCCESS';
      requestId: string;
      result: SanitizedConfigResult;
    }
  | {
      type: 'PARSE_FAILURE';
      requestId: string;
      error: {
        code: string;
        message: string;
      };
    }
  | {
      type: 'CANCELLED';
      requestId: string;
    };

