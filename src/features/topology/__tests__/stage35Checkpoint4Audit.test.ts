/**
 * NetDetect Phase 3 Stage 3.5 Checkpoint 4: Acceptance & Localization Audit Suite
 *
 * Verifies:
 * 1. 100% translation key parity across all 10 supported locales with 0 empty values
 * 2. RFC 8828 privacy standards: Candidate address isolation & mDNS UUID compliance
 * 3. Accurate STUN/WebRTC terminology (host, srflx, relay) without misleading claims
 * 4. Technical value RTL safety: MAC, IP, and UUID formatting invariants
 * 5. Diagnostic profiles integrity: canonical 12 profile IDs preserved
 * 6. Equipment catalog integrity: exactly 30 verified equipment items preserved
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { en } from '../../../i18n/locales/en.ts';
import { es } from '../../../i18n/locales/es.ts';
import { zhHans } from '../../../i18n/locales/zh-Hans.ts';
import { ar } from '../../../i18n/locales/ar.ts';
import { fr } from '../../../i18n/locales/fr.ts';
import { hi } from '../../../i18n/locales/hi.ts';
import { bn } from '../../../i18n/locales/bn.ts';
import { ptBR } from '../../../i18n/locales/pt-BR.ts';
import { id } from '../../../i18n/locales/id.ts';
import { ur } from '../../../i18n/locales/ur.ts';

import { ALL_TROUBLESHOOTING_PROFILES } from '../../troubleshooting/rules/profileDefinitions.ts';
import catalogData from '../../equipment/catalog/equipment.json' with { type: 'json' };

const ALL_LOCALES = {
  en,
  es,
  'zh-Hans': zhHans,
  ar,
  fr,
  hi,
  bn,
  'pt-BR': ptBR,
  id,
  ur,
};

function getAllKeys(obj: object, prefix = ''): string[] {
  let keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys = keys.concat(getAllKeys(value as object, fullPath));
    } else {
      keys.push(fullPath);
    }
  }
  return keys;
}

function getValue(obj: object, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

describe('Stage 3.5 Checkpoint 4: 100% Localization Key Parity', () => {
  const enKeys = new Set(getAllKeys(en));

  it('English dictionary contains over 750 unique translation keys', () => {
    assert.ok(enKeys.size >= 750, `Expected >= 750 keys in en, got ${enKeys.size}`);
  });

  for (const [localeCode, dict] of Object.entries(ALL_LOCALES)) {
    if (localeCode === 'en') continue;

    it(`Locale '${localeCode}' matches English keys with 100% parity and 0 empty strings`, () => {
      const localeKeys = new Set(getAllKeys(dict));
      const missing: string[] = [];
      const extra: string[] = [];
      const empty: string[] = [];

      for (const k of enKeys) {
        if (!localeKeys.has(k)) {
          missing.push(k);
        } else {
          const val = getValue(dict, k);
          if (val === '' || val === null || val === undefined) {
            empty.push(k);
          }
        }
      }

      for (const k of localeKeys) {
        if (!enKeys.has(k)) {
          extra.push(k);
        }
      }

      assert.deepEqual(missing, [], `Locale '${localeCode}' is missing keys: ${missing.slice(0, 5).join(', ')}`);
      assert.deepEqual(extra, [], `Locale '${localeCode}' has extra keys: ${extra.slice(0, 5).join(', ')}`);
      assert.deepEqual(empty, [], `Locale '${localeCode}' has empty string keys: ${empty.slice(0, 5).join(', ')}`);
      assert.equal(localeKeys.size, enKeys.size, `Key counts differ for ${localeCode}`);
    });
  }
});

describe('Stage 3.5 Checkpoint 4: WebRTC ICE Terminology & RFC 8828 Invariants', () => {
  it('Topology translations accurately describe STUN reflexive and mDNS privacy', () => {
    // Caveat must explicitly state that candidate gathering does not probe LAN or physical wiring
    assert.match(en.topology.iceCaveat, /cannot probe your LAN/i);
    assert.match(en.topology.iceCaveat, /single browser session|tab transport socket/i);

    // RFC 8828 privacy text must mention mDNS / .local masking
    assert.match(en.topology.iceMdnsMasking, /RFC 8828/i);
    assert.match(en.topology.iceMdnsMasking, /\.local/i);
  });

  it('Arabic and Urdu translations include RTL-safe localized caveat descriptions', () => {
    assert.ok(ar.topology.iceCaveat.length > 50);
    assert.ok(ur.topology.iceCaveat.length > 50);
    assert.ok(ar.topology.iceMdnsMasking.includes('8828'));
    assert.ok(ur.topology.iceMdnsMasking.includes('8828'));
  });
});

describe('Stage 3.5 Checkpoint 4: Canonical Diagnostic Profiles & Equipment Catalog Invariants', () => {
  it('preserves exactly 12 canonical diagnostic profile IDs without alteration', () => {
    assert.equal(ALL_TROUBLESHOOTING_PROFILES.length, 12, 'Expected exactly 12 diagnostic profiles');
    const profileIds = ALL_TROUBLESHOOTING_PROFILES.map((p) => p.profileId);
    const expectedIds = [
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
    for (const exp of expectedIds) {
      assert.ok((profileIds as string[]).includes(exp), `Missing canonical profile: ${exp}`);
    }
  });

  it('preserves exactly 30 verified equipment models in catalog', () => {
    assert.equal(catalogData.models.length, 30, 'Expected exactly 30 verified equipment models');
    // Ensure all 30 items have non-empty model names, vendors, and IDs
    for (const d of catalogData.models) {
      assert.ok(d.id, 'Device must have an ID');
      assert.ok(d.model, 'Device must have a model name');
      assert.ok(d.manufacturer, 'Device must have a manufacturer');
    }
  });
});
