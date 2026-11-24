/**
 * Equipment Localization Test Suite
 * Stage 3.3 Checkpoint 4 — Verifies all 10 locale files have complete
 * equipment translation blocks with no missing keys vs. English reference.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Import all 10 locale objects
import { en } from '../../../i18n/locales/en.ts';
import { ar } from '../../../i18n/locales/ar.ts';
import { ur } from '../../../i18n/locales/ur.ts';
import { fr } from '../../../i18n/locales/fr.ts';
import { hi } from '../../../i18n/locales/hi.ts';
import { bn } from '../../../i18n/locales/bn.ts';
import { es } from '../../../i18n/locales/es.ts';
import { zhHans } from '../../../i18n/locales/zh-Hans.ts';
import { ptBR } from '../../../i18n/locales/pt-BR.ts';
import { id } from '../../../i18n/locales/id.ts';
import { SUPPORTED_LOCALES } from '../../../i18n/constants.ts';

// All locales with their label
const ALL_LOCALES = [
  { code: 'en', locale: en },
  { code: 'ar', locale: ar },
  { code: 'ur', locale: ur },
  { code: 'fr', locale: fr },
  { code: 'hi', locale: hi },
  { code: 'bn', locale: bn },
  { code: 'es', locale: es },
  { code: 'zh-Hans', locale: zhHans },
  { code: 'pt-BR', locale: ptBR },
  { code: 'id', locale: id },
] as const;

// All keys from the English equipment block — ground truth
const EN_EQUIPMENT_KEYS = Object.keys(en.equipment) as (keyof typeof en.equipment)[];

describe('Equipment Localization — All 10 Locales', () => {
  it('English locale has a non-empty equipment block', () => {
    assert.ok(en.equipment, 'en.equipment must exist');
    assert.ok(EN_EQUIPMENT_KEYS.length > 0, 'en.equipment must have at least one key');
  });

  for (const { code, locale } of ALL_LOCALES) {
    describe(`Locale: ${code}`, () => {
      it('has an equipment block', () => {
        assert.ok(locale.equipment, `${code}.equipment must exist`);
        assert.strictEqual(typeof locale.equipment, 'object', `${code}.equipment must be an object`);
      });

      it('has no missing keys vs. English', () => {
        const localeKeys = Object.keys(locale.equipment);
        const missing = EN_EQUIPMENT_KEYS.filter(k => !localeKeys.includes(k));
        assert.deepStrictEqual(
          missing,
          [],
          `${code}.equipment is missing keys: ${missing.join(', ')}`
        );
      });

      it('has no empty string values for required keys', () => {
        const emptyKeys = EN_EQUIPMENT_KEYS.filter(k => {
          const val = (locale.equipment as unknown as Record<string, unknown>)[k];
          return val === '' || val === null || val === undefined;
        });
        assert.deepStrictEqual(
          emptyKeys,
          [],
          `${code}.equipment has empty/null values for: ${emptyKeys.join(', ')}`
        );
      });

      it('preserves all {placeholder} tokens from English', () => {
        const placeholderPattern = /\{[a-zA-Z]+\}/g;
        const mismatches: string[] = [];

        for (const key of EN_EQUIPMENT_KEYS) {
          const enVal = en.equipment[key] as string;
          const localeVal = (locale.equipment as unknown as Record<string, string>)[key];
          if (!enVal || !localeVal) continue;

          const enPlaceholders = (enVal.match(placeholderPattern) ?? []).sort();
          const localePlaceholders = (localeVal.match(placeholderPattern) ?? []).sort();

          if (JSON.stringify(enPlaceholders) !== JSON.stringify(localePlaceholders)) {
            mismatches.push(
              `${key}: en=${JSON.stringify(enPlaceholders)}, ${code}=${JSON.stringify(localePlaceholders)}`
            );
          }
        }

        assert.deepStrictEqual(
          mismatches,
          [],
          `${code}.equipment has placeholder mismatches:\n${mismatches.join('\n')}`
        );
      });
    });
  }

  describe('RTL Locale Metadata (via SUPPORTED_LOCALES constants)', () => {
    it('Arabic locale is registered as RTL in SUPPORTED_LOCALES', () => {
      const arMeta = SUPPORTED_LOCALES.find(l => l.code === 'ar');
      assert.ok(arMeta, 'ar must be in SUPPORTED_LOCALES');
      assert.strictEqual(arMeta.dir, 'rtl', 'ar.dir must be rtl');
    });

    it('Urdu locale is registered as RTL in SUPPORTED_LOCALES', () => {
      const urMeta = SUPPORTED_LOCALES.find(l => l.code === 'ur');
      assert.ok(urMeta, 'ur must be in SUPPORTED_LOCALES');
      assert.strictEqual(urMeta.dir, 'rtl', 'ur.dir must be rtl');
    });

    it('All other locales are registered as LTR in SUPPORTED_LOCALES', () => {
      const ltrCodes = ['en', 'fr', 'hi', 'bn', 'es', 'zh-Hans', 'pt-BR', 'id'];
      for (const ltrCode of ltrCodes) {
        const meta = SUPPORTED_LOCALES.find(l => l.code === ltrCode);
        assert.ok(meta, `${ltrCode} must be in SUPPORTED_LOCALES`);
        assert.strictEqual(meta.dir, 'ltr', `${ltrCode}.dir must be ltr, got: ${meta.dir}`);
      }
    });
  });

  describe('Key Count Consistency', () => {
    it('all locales have the same number of equipment keys as English', () => {
      const enCount = EN_EQUIPMENT_KEYS.length;
      for (const { code, locale } of ALL_LOCALES) {
        const localeCount = Object.keys(locale.equipment).length;
        assert.strictEqual(
          localeCount,
          enCount,
          `${code}.equipment has ${localeCount} keys, expected ${enCount}`
        );
      }
    });
  });
});
