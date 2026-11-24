/**
 * NetDetect Parser Sanitization & Security Primitives
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Implements deterministic MAC masking, IP validation, hostname sanitization,
 * and sensitive credential detection strictly inside the Worker boundary.
 */

// Matches standard MAC address formats: XX:XX:XX:XX:XX:XX, XX-XX-XX-XX-XX-XX, or XXXX.XXXX.XXXX
const MAC_CLEAN_REGEX = /^[0-9a-fA-F]{12}$/;

/**
 * Masks a MAC address, preserving only the first 3 octets (OUI vendor prefix)
 * and redacting the last 3 octets with 'XX:XX:XX' for consumer privacy.
 */
export function maskMacAddress(rawMac: string | null | undefined): {
  maskedMac: string;
  fullMaskedMac: string;
  oui: string | null;
  valid: boolean;
} {
  if (!rawMac || typeof rawMac !== 'string') {
    return { maskedMac: 'XX:XX:XX:XX:XX:XX', fullMaskedMac: 'XX:XX:XX:XX:XX:XX', oui: null, valid: false };
  }

  // Strip common delimiters
  const cleanHex = rawMac.replace(/[:.-]/g, '').trim();

  if (!MAC_CLEAN_REGEX.test(cleanHex)) {
    return { maskedMac: 'XX:XX:XX:XX:XX:XX', fullMaskedMac: 'XX:XX:XX:XX:XX:XX', oui: null, valid: false };
  }

  const upper = cleanHex.toUpperCase();
  const o1 = upper.slice(0, 2);
  const o2 = upper.slice(2, 4);
  const o3 = upper.slice(4, 6);

  const oui = `${o1}:${o2}:${o3}`;
  const maskedMac = `${oui}:XX:XX:XX`;
  const fullMaskedMac = 'XX:XX:XX:XX:XX:XX';

  return { maskedMac, fullMaskedMac, oui, valid: true };
}

/**
 * Validates IPv4 address dotted-decimal format (0.0.0.0 to 255.255.255.255).
 * Disallows leading zeroes on multi-digit octets (octal injection prevention).
 */
export function isValidIpv4(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;

  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false; // No leading zeroes
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return true;
}

/**
 * Validates standard IPv6 address syntax including :: abbreviation and compressed zeroes.
 */
export function isValidIpv6(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  const trimmed = ip.trim();
  // Standard RFC 4291 regex for IPv6 validation
  const ipv6Regex =
    /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
  return ipv6Regex.test(trimmed);
}

/**
 * Validates and returns normalized IP (IPv4 or IPv6), or null if invalid.
 */
export function validateIpAddress(rawIp: string | null | undefined): string | null {
  if (!rawIp || typeof rawIp !== 'string') return null;
  const clean = rawIp.trim();
  if (isValidIpv4(clean) || isValidIpv6(clean)) {
    return clean;
  }
  return null;
}

/**
 * Sanitizes a client hostname:
 * - Strips non-printable ASCII (<32 or >126)
 * - Truncates to max 64 characters
 * - Trims whitespace
 */
export function sanitizeHostname(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;

  // Filter non-printable ASCII
  const clean = raw
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, 64);

  return clean.length > 0 ? clean : null;
}

/**
 * Identifies sensitive configuration keys that must be discarded immediately.
 */
const SENSITIVE_KEY_PATTERNS = [
  /key/i,
  /password/i,
  /secret/i,
  /psk/i,
  /passphrase/i,
  /auth/i,
  /token/i,
  /pin/i,
  /hash/i,
  /private/i,
  /privkey/i,
  /cert/i,
  /certificate/i,
  /rsa/i,
  /ecdsa/i,
  /ed25519/i,
  /ssl/i,
  /ssh/i,
  /tls/i,
  /bearer/i,
  /cookie/i,
  /credential/i,
];

export function isSensitiveKey(keyName: string): boolean {
  if (!keyName) return false;
  const lower = keyName.toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(lower));
}

