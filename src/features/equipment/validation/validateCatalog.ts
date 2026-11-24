/**
 * NetDetect Equipment Catalog Validator
 * Phase 3 Stage 3.3 Checkpoint 1
 *
 * Implements deterministic schema validation and technical integrity checks
 * for the verified equipment catalog without external runtime dependencies.
 */

import type {
  EquipmentCatalog,
  EquipmentItem,
  EquipmentCategory,
  WiFiGeneration,
  SourceType,
} from '../types/equipment.ts';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  validatedCount: number;
}

const ALLOWED_MANUFACTURERS = new Set([
  'ASUS',
  'GL.iNet',
  'TP-Link',
  'Ubiquiti',
  'NETGEAR',
  'AVM',
  'eero',
]);

const ALLOWED_CATEGORIES: Set<EquipmentCategory> = new Set([
  'router',
  'mesh-system',
  'modem',
  'gateway',
  'switch',
  'access-point',
]);

const ALLOWED_WIFI_GENS: Set<WiFiGeneration> = new Set([
  'wifi-4',
  'wifi-5',
  'wifi-6',
  'wifi-6e',
  'wifi-7',
  'none',
]);

const ALLOWED_SOURCE_TYPES: Set<SourceType> = new Set([
  'manufacturer-specs',
  'manufacturer-datasheet',
  'fcc-filing',
  'openwrt-toh',
  'lab-test-report',
  'regulatory-filing',
]);

const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const URL_REGEX = /^https?:\/\/.+/;

export function validateEquipmentItem(item: EquipmentItem, seenIds: Set<string>): string[] {
  const errors: string[] = [];
  const prefix = `[${item.id || 'MISSING_ID'}]`;

  // ID checks
  if (!item.id || typeof item.id !== 'string') {
    errors.push(`${prefix} Missing or invalid 'id' property.`);
  } else {
    if (!SLUG_REGEX.test(item.id)) {
      errors.push(`${prefix} ID does not match lowercase kebab-case slug pattern.`);
    }
    if (seenIds.has(item.id)) {
      errors.push(`${prefix} Duplicate ID detected: '${item.id}'.`);
    } else {
      seenIds.add(item.id);
    }
  }

  // Manufacturer & Model
  if (!ALLOWED_MANUFACTURERS.has(item.manufacturer)) {
    errors.push(`${prefix} Invalid manufacturer: '${item.manufacturer}'.`);
  }
  if (!item.model || typeof item.model !== 'string' || item.model.trim().length === 0) {
    errors.push(`${prefix} Model name must be a non-empty string.`);
  }

  // Category
  if (!ALLOWED_CATEGORIES.has(item.category)) {
    errors.push(`${prefix} Invalid category: '${item.category}'.`);
  }

  // Description
  if (!item.description || item.description.length < 10) {
    errors.push(`${prefix} Description must be at least 10 characters long.`);
  }

  // Interfaces
  if (!item.interfaces || !Array.isArray(item.interfaces.wanPorts) || !Array.isArray(item.interfaces.lanPorts)) {
    errors.push(`${prefix} Interfaces must define 'wanPorts' and 'lanPorts' arrays.`);
  } else {
    for (const p of item.interfaces.wanPorts) {
      if (typeof p.speedMbps !== 'number' || p.speedMbps < 10) {
        errors.push(`${prefix} WAN port speedMbps must be >= 10, got ${p.speedMbps}.`);
      }
    }
    for (const p of item.interfaces.lanPorts) {
      if (typeof p.speedMbps !== 'number' || p.speedMbps < 10) {
        errors.push(`${prefix} LAN port speedMbps must be >= 10, got ${p.speedMbps}.`);
      }
      if (typeof p.count !== 'number' || p.count < 0) {
        errors.push(`${prefix} LAN port count must be >= 0, got ${p.count}.`);
      }
    }
  }

  // Hardware specs - Safeguard 6: Unknown specs must remain null / unknown, NEVER 0
  if (!item.hardware) {
    errors.push(`${prefix} Missing 'hardware' specification object.`);
  } else {
    const hw = item.hardware;
    if (hw.ramMb === 0) {
      errors.push(`${prefix} RAM cannot be 0. Unknown RAM must be represented as null.`);
    }
    if (hw.flashMb === 0) {
      errors.push(`${prefix} Flash storage cannot be 0. Unknown Flash must be represented as null.`);
    }
    if (hw.cpuClockMhz === 0) {
      errors.push(`${prefix} CPU clock cannot be 0. Unknown clock must be represented as null.`);
    }
    if (hw.cpuCores === 0) {
      errors.push(`${prefix} CPU cores cannot be 0. Unknown cores must be represented as null.`);
    }
    if (hw.ramMb !== null && typeof hw.ramMb === 'number' && hw.ramMb < 16) {
      errors.push(`${prefix} RAM must be at least 16 MB if specified, got ${hw.ramMb}.`);
    }
  }

  // Wireless specs
  if (!item.wireless) {
    errors.push(`${prefix} Missing 'wireless' specification object.`);
  } else {
    const wl = item.wireless;
    if (!ALLOWED_WIFI_GENS.has(wl.generation)) {
      errors.push(`${prefix} Invalid Wi-Fi generation: '${wl.generation}'.`);
    }
    if (typeof wl.maxTheoreticalPhyMbps !== 'number' || wl.maxTheoreticalPhyMbps < 0) {
      errors.push(`${prefix} maxTheoreticalPhyMbps must be a non-negative number.`);
    }

    // Technical Honesty: verify real-world throughput is separated from PHY rate
    if (wl.testedRealWorldThroughputMbps) {
      const rw = wl.testedRealWorldThroughputMbps;
      if (rw.closeRange1m !== undefined && (typeof rw.closeRange1m !== 'number' || rw.closeRange1m < 0)) {
        errors.push(`${prefix} Real-world throughput closeRange1m must be a non-negative number.`);
      }
      if (rw.closeRange1m && rw.closeRange1m > wl.maxTheoreticalPhyMbps && wl.maxTheoreticalPhyMbps > 0) {
        errors.push(`${prefix} Real-world throughput (${rw.closeRange1m} Mbps) cannot exceed theoretical PHY ceiling (${wl.maxTheoreticalPhyMbps} Mbps).`);
      }
    }
  }

  // Software capabilities
  if (!item.software) {
    errors.push(`${prefix} Missing 'software' specification object.`);
  } else {
    const sw = item.software;
    if (!sw.firmwareEcosystem || typeof sw.firmwareEcosystem !== 'string') {
      errors.push(`${prefix} Missing 'firmwareEcosystem' string.`);
    }
    if (!sw.sqmSupport || typeof sw.sqmSupport.capable === 'undefined') {
      errors.push(`${prefix} Missing 'sqmSupport.capable' property.`);
    }
  }

  // Sources - Minimum 2 authoritative sources required
  if (!Array.isArray(item.sources) || item.sources.length < 2) {
    errors.push(`${prefix} Every verified model must contain at least 2 authoritative sources (found ${item.sources?.length || 0}).`);
  } else {
    for (let i = 0; i < item.sources.length; i++) {
      const src = item.sources[i];
      if (!src.title || src.title.length < 3) {
        errors.push(`${prefix} Source #${i + 1} has missing or too short title.`);
      }
      if (!src.url || !URL_REGEX.test(src.url)) {
        errors.push(`${prefix} Source #${i + 1} URL must be a valid http/https URL, got '${src.url}'.`);
      }
      if (!src.publisher || src.publisher.length < 2) {
        errors.push(`${prefix} Source #${i + 1} has missing or too short publisher.`);
      }
      if (!ALLOWED_SOURCE_TYPES.has(src.type)) {
        errors.push(`${prefix} Source #${i + 1} invalid type: '${src.type}'.`);
      }
      if (!src.verifiedDate || !DATE_REGEX.test(src.verifiedDate)) {
        errors.push(`${prefix} Source #${i + 1} verifiedDate must match YYYY-MM-DD format.`);
      }
      if (!Array.isArray(src.supportedFields) || src.supportedFields.length === 0) {
        errors.push(`${prefix} Source #${i + 1} must list at least one supportedField.`);
      }
    }
  }

  // Verification metadata
  if (!item.verification) {
    errors.push(`${prefix} Missing 'verification' metadata object.`);
  } else {
    const v = item.verification;
    if (!['verified', 'partially_verified', 'unverified'].includes(v.status)) {
      errors.push(`${prefix} Invalid verification status: '${v.status}'.`);
    }
    if (!v.verificationDate || !DATE_REGEX.test(v.verificationDate)) {
      errors.push(`${prefix} Verification date must match YYYY-MM-DD.`);
    }
    if (!['high', 'medium', 'low'].includes(v.confidence)) {
      errors.push(`${prefix} Invalid verification confidence: '${v.confidence}'.`);
    }
  }

  // Last verified date
  if (!item.lastVerifiedDate || !DATE_REGEX.test(item.lastVerifiedDate)) {
    errors.push(`${prefix} lastVerifiedDate must match YYYY-MM-DD.`);
  }

  return errors;
}

export function validateEquipmentCatalog(catalog: EquipmentCatalog): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!catalog.version || typeof catalog.version !== 'string') {
    errors.push("Catalog top-level missing 'version' string.");
  }
  if (!catalog.lastUpdated || !DATE_REGEX.test(catalog.lastUpdated)) {
    errors.push("Catalog 'lastUpdated' must match YYYY-MM-DD format.");
  }
  if (typeof catalog.totalModels !== 'number' || catalog.totalModels < 1) {
    errors.push("Catalog 'totalModels' must be an integer >= 1.");
  }
  if (!Array.isArray(catalog.models)) {
    errors.push("Catalog 'models' must be an array.");
    return { valid: false, errors, warnings, validatedCount: 0 };
  }

  if (catalog.models.length !== catalog.totalModels) {
    errors.push(`Catalog 'totalModels' (${catalog.totalModels}) does not match models.length (${catalog.models.length}).`);
  }

  const seenIds = new Set<string>();
  for (const item of catalog.models) {
    const itemErrors = validateEquipmentItem(item, seenIds);
    errors.push(...itemErrors);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    validatedCount: catalog.models.length,
  };
}

