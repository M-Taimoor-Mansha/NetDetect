/**
 * NetDetect Equipment Catalog Automated Tests
 * Phase 3 Stage 3.3 Checkpoint 1
 *
 * Validates schema conformity, data integrity, source traceability,
 * unknown-value semantics, and technical honesty of the verified catalog.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  validateEquipmentCatalog,
  validateEquipmentItem,
} from '../validation/validateCatalog.ts';
import type { EquipmentCatalog, EquipmentItem } from '../types/equipment.ts';

// Load catalog data from static JSON file
const catalogPath = resolve(process.cwd(), 'src/features/equipment/catalog/equipment.json');
const rawCatalogData = readFileSync(catalogPath, 'utf-8');
const catalog: EquipmentCatalog = JSON.parse(rawCatalogData);

describe('NetDetect Stage 3.3 Checkpoint 1: Verified Equipment Catalog', () => {
  describe('1. Schema Validation and Structural Integrity', () => {
    it('passes complete catalog schema validation with zero errors', () => {
      const result = validateEquipmentCatalog(catalog);
      if (!result.valid) {
        console.error('Validation errors:', result.errors);
      }
      assert.strictEqual(result.valid, true, `Catalog validation failed: ${result.errors.join('; ')}`);
      assert.strictEqual(result.errors.length, 0);
    });

    it('contains between 25 and 40 verified equipment models', () => {
      assert.ok(
        catalog.models.length >= 25 && catalog.models.length <= 40,
        `Expected between 25 and 40 models, found ${catalog.models.length}`
      );
      assert.strictEqual(catalog.models.length, catalog.totalModels);
    });

    it('enforces unique, lower-case kebab-case IDs for every model', () => {
      const seenIds = new Set<string>();
      for (const model of catalog.models) {
        assert.ok(!seenIds.has(model.id), `Duplicate ID found: ${model.id}`);
        assert.match(model.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `Invalid slug ID format: ${model.id}`);
        seenIds.add(model.id);
      }
    });

    it('represents all 7 required target manufacturers with balanced distribution', () => {
      const counts: Record<string, number> = {};
      for (const model of catalog.models) {
        counts[model.manufacturer] = (counts[model.manufacturer] || 0) + 1;
      }

      const requiredMfrs = ['ASUS', 'GL.iNet', 'TP-Link', 'Ubiquiti', 'NETGEAR', 'AVM', 'eero'];
      for (const mfr of requiredMfrs) {
        assert.ok(counts[mfr] && counts[mfr] >= 3, `Expected at least 3 models for ${mfr}, got ${counts[mfr] || 0}`);
      }
    });

    it('covers multiple equipment categories', () => {
      const categories = new Set(catalog.models.map((m) => m.category));
      assert.ok(categories.has('router'), 'Expected router category');
      assert.ok(categories.has('mesh-system'), 'Expected mesh-system category');
      assert.ok(categories.has('gateway'), 'Expected gateway category');
      assert.ok(categories.has('access-point'), 'Expected access-point category');
    });
  });

  describe('2. Source Quality and Research Traceability', () => {
    it('every model has at least two authoritative model-specific sources', () => {
      for (const model of catalog.models) {
        assert.ok(
          Array.isArray(model.sources) && model.sources.length >= 2,
          `Model ${model.id} has less than 2 sources (${model.sources?.length || 0})`
        );
      }
    });

    it('all source references have valid titles, URLs, publishers, and dates', () => {
      for (const model of catalog.models) {
        for (const [idx, src] of model.sources.entries()) {
          assert.ok(src.title && src.title.length >= 5, `Model ${model.id} source #${idx + 1} title too short`);
          assert.match(src.url, /^https?:\/\/.+/, `Model ${model.id} source #${idx + 1} invalid URL: ${src.url}`);
          assert.ok(src.publisher && src.publisher.length >= 2, `Model ${model.id} source #${idx + 1} invalid publisher`);
          assert.match(src.verifiedDate, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, `Model ${model.id} source #${idx + 1} invalid date`);
          assert.ok(
            Array.isArray(src.supportedFields) && src.supportedFields.length > 0,
            `Model ${model.id} source #${idx + 1} missing supportedFields`
          );
        }
      }
    });

    it('every model has high confidence verification metadata and lastVerifiedDate', () => {
      for (const model of catalog.models) {
        assert.strictEqual(model.verification.status, 'verified');
        assert.strictEqual(model.verification.confidence, 'high');
        assert.match(model.verification.verificationDate, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
        assert.match(model.lastVerifiedDate, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
      }
    });
  });

  describe('3. Safeguards & Technical Honesty', () => {
    it('Safeguard 6: unknown hardware specs are strictly represented as null or unknown, NEVER zero', () => {
      for (const model of catalog.models) {
        const hw = model.hardware;
        assert.notStrictEqual(hw.ramMb, 0, `Model ${model.id} has ramMb = 0 (unknown must be null)`);
        assert.notStrictEqual(hw.flashMb, 0, `Model ${model.id} has flashMb = 0 (unknown must be null)`);
        assert.notStrictEqual(hw.cpuClockMhz, 0, `Model ${model.id} has cpuClockMhz = 0 (unknown must be null)`);
        assert.notStrictEqual(hw.cpuCores, 0, `Model ${model.id} has cpuCores = 0 (unknown must be null)`);
      }
    });

    it('Safeguard 4: theoretical PHY rate is separated from real-world throughput', () => {
      for (const model of catalog.models) {
        const wl = model.wireless;
        assert.ok(typeof wl.maxTheoreticalPhyMbps === 'number', `Model ${model.id} missing maxTheoreticalPhyMbps`);

        if (wl.testedRealWorldThroughputMbps && wl.testedRealWorldThroughputMbps.closeRange1m) {
          assert.ok(
            wl.testedRealWorldThroughputMbps.closeRange1m <= wl.maxTheoreticalPhyMbps,
            `Model ${model.id} real-world throughput (${wl.testedRealWorldThroughputMbps.closeRange1m}) cannot exceed theoretical PHY (${wl.maxTheoreticalPhyMbps})`
          );
        }
      }
    });

    it('documents known limitations and quirks honestly for every model', () => {
      for (const model of catalog.models) {
        assert.ok(
          Array.isArray(model.knownLimitations) && model.knownLimitations.length >= 1,
          `Model ${model.id} must document at least one technical limitation or hardware quirk`
        );
      }
    });
  });

  describe('4. Rejection of Invalid or Malformed Records', () => {
    it('rejects an item with fewer than 2 sources', () => {
      const invalidItem: EquipmentItem = {
        ...catalog.models[0],
        id: 'test-single-source',
        sources: [catalog.models[0].sources[0]], // only 1 source
      };
      const errors = validateEquipmentItem(invalidItem, new Set());
      assert.ok(errors.some((e) => e.includes('at least 2 authoritative sources')));
    });

    it('rejects an item with unknown RAM converted to zero', () => {
      const invalidItem: EquipmentItem = {
        ...catalog.models[0],
        id: 'test-zero-ram',
        hardware: {
          ...catalog.models[0].hardware,
          ramMb: 0, // Invalid: should be null
        },
      };
      const errors = validateEquipmentItem(invalidItem, new Set());
      assert.ok(errors.some((e) => e.includes('RAM cannot be 0')));
    });

    it('rejects an item with invalid manufacturer', () => {
      const invalidItem: EquipmentItem = {
        ...catalog.models[0],
        id: 'test-invalid-mfr',
        manufacturer: 'GenericHackerRouter' as EquipmentItem['manufacturer'],
      };
      const errors = validateEquipmentItem(invalidItem, new Set());
      assert.ok(errors.some((e) => e.includes('Invalid manufacturer')));
    });

    it('rejects duplicate IDs across items', () => {
      const seen = new Set<string>();
      seen.add(catalog.models[0].id);
      const errors = validateEquipmentItem(catalog.models[0], seen);
      assert.ok(errors.some((e) => e.includes('Duplicate ID detected')));
    });
  });

  describe('5. Regression Protection: Canonical Diagnostic Profile Integrity', () => {
    it('preserves all 12 canonical diagnostic profile IDs without modification', async () => {
      const { ALL_TROUBLESHOOTING_PROFILES } = await import(
        '../../troubleshooting/rules/profileDefinitions.ts'
      );
      assert.strictEqual(ALL_TROUBLESHOOTING_PROFILES.length, 12);
      const profileIds = ALL_TROUBLESHOOTING_PROFILES.map((p) => p.profileId);
      const expectedCanonicalIds = [
        'elevated-base-latency',
        'elevated-datachannel-jitter',
        'datachannel-message-loss',
        'downlink-bufferbloat',
        'uplink-bufferbloat',
        'potential-100mbps-link-bottleneck',
        'asymmetric-upload-constraint',
        'dns-initiation-delay',
        'intermittent-transport-drops',
        'potential-local-wireless-degradation',
        'realtime-gaming-constraints',
        'realtime-video-collaboration-constraints',
      ];
      assert.deepStrictEqual(profileIds, expectedCanonicalIds);
    });
  });
});
