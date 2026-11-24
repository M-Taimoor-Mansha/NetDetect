/**
 * NetDetect Smart Equipment Advisor — Stage 3.4 Checkpoint 4 Localization Audit
 *
 * Verifies:
 * 1. 100% key parity between English baseline and all 9 target locales for the advisor namespace
 * 2. Exact preservation of interpolation variables ({count}, {percent}, {unmetCount}, etc.)
 * 3. advisorI18n dynamic key resolver coverage across all 10 locales for criteria, explanations, caveats, categories
 * 4. RTL text presence and valid non-empty translations for Arabic and Urdu
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { en } from '../../../../i18n/locales/en.ts';
import { zhHans } from '../../../../i18n/locales/zh-Hans.ts';
import { es } from '../../../../i18n/locales/es.ts';
import { fr } from '../../../../i18n/locales/fr.ts';
import { ptBR } from '../../../../i18n/locales/pt-BR.ts';
import { id } from '../../../../i18n/locales/id.ts';
import { hi } from '../../../../i18n/locales/hi.ts';
import { bn } from '../../../../i18n/locales/bn.ts';
import { ar } from '../../../../i18n/locales/ar.ts';
import { ur } from '../../../../i18n/locales/ur.ts';

import { getAdvisorText } from '../advisorI18n.ts';
import type { LocaleCode, Translations } from '../../../../i18n/types.ts';

const locales: Record<LocaleCode, Translations> = {
  en,
  'zh-Hans': zhHans,
  es,
  fr,
  'pt-BR': ptBR,
  id,
  hi,
  bn,
  ar,
  ur,
};

const localeCodes: LocaleCode[] = [
  'en',
  'zh-Hans',
  'es',
  'fr',
  'pt-BR',
  'id',
  'hi',
  'bn',
  'ar',
  'ur',
];

describe('Stage 3.4 CP4 Localization Audit: Key Parity & Completeness', () => {
  const enAdvisorKeys = Object.keys(en.advisor) as Array<keyof typeof en.advisor>;

  it('en.advisor defines comprehensive set of advisor keys', () => {
    assert.ok(enAdvisorKeys.length >= 120, `Expected >= 120 keys, got ${enAdvisorKeys.length}`);
  });

  for (const localeCode of localeCodes) {
    if (localeCode === 'en') continue;

    it(`locale '${localeCode}' contains all advisor keys without omissions`, () => {
      const targetDict = locales[localeCode];
      const targetAdvisor = targetDict.advisor;
      assert.ok(targetAdvisor, `Advisor namespace missing in locale ${localeCode}`);

      const missingKeys: string[] = [];
      const emptyKeys: string[] = [];

      for (const key of enAdvisorKeys) {
        if (!(key in targetAdvisor)) {
          missingKeys.push(key);
        } else if (!targetAdvisor[key] || targetAdvisor[key].trim() === '') {
          emptyKeys.push(key);
        }
      }

      assert.deepEqual(
        missingKeys,
        [],
        `Locale '${localeCode}' is missing keys: ${missingKeys.join(', ')}`
      );
      assert.deepEqual(
        emptyKeys,
        [],
        `Locale '${localeCode}' has empty string keys: ${emptyKeys.join(', ')}`
      );
    });
  }
});

describe('Stage 3.4 CP4 Localization Audit: Interpolation Variable Integrity', () => {
  const variableRegex = /\{([a-zA-Z0-9_]+)\}/g;
  const enAdvisor = en.advisor;

  for (const key of Object.keys(enAdvisor) as Array<keyof typeof enAdvisor>) {
    const enText = enAdvisor[key];
    const enVars = [...enText.matchAll(variableRegex)].map((m) => m[1]);

    if (enVars.length > 0) {
      for (const localeCode of localeCodes) {
        if (localeCode === 'en') continue;

        it(`preserves variables [${enVars.join(', ')}] in '${key}' for locale '${localeCode}'`, () => {
          const targetText = locales[localeCode].advisor[key];
          assert.ok(targetText, `Missing text for ${key} in ${localeCode}`);

          const targetVars = [...targetText.matchAll(variableRegex)].map((m) => m[1]);
          for (const v of enVars) {
            assert.ok(
              targetVars.includes(v),
              `Locale '${localeCode}' key '${key}' missing variable {${v}}. Found: [${targetVars.join(', ')}] in: "${targetText}"`
            );
          }
        });
      }
    }
  }
});

describe('Stage 3.4 CP4 Localization Audit: Dynamic Key Resolver (advisorI18n.ts)', () => {
  const dynamicKeys = [
    // Criteria
    'advisor.criteria.wanThroughput',
    'advisor.criteria.lanPortsCount',
    'advisor.criteria.lanPortsSpeed',
    'advisor.criteria.wifiGen',
    'advisor.criteria.wifiBands',
    'advisor.criteria.sqmSupport',
    'advisor.criteria.openwrt',
    'advisor.criteria.wireguard',
    'advisor.criteria.ipv6',
    'advisor.criteria.vlan',
    'advisor.criteria.budget',
    // Explanations
    'advisor.explanation.wanSupported',
    'advisor.explanation.wanBottleneck',
    'advisor.explanation.lanCountSufficient',
    'advisor.explanation.lanCountInsufficient',
    'advisor.explanation.lanSpeedSupported',
    'advisor.explanation.lanSpeedBottleneck',
    'advisor.explanation.wifiGenSupported',
    'advisor.explanation.wifiGenMismatch',
    'advisor.explanation.wifiBandsSupported',
    'advisor.explanation.wifiBandsMismatch',
    'advisor.explanation.sqmSupported',
    'advisor.explanation.sqmUnsupported',
    'advisor.explanation.openwrtOfficial',
    'advisor.explanation.openwrtUnsupported',
    'advisor.explanation.wireguardSupported',
    'advisor.explanation.wireguardUnsupported',
    'advisor.explanation.ipv6Supported',
    'advisor.explanation.ipv6Unsupported',
    'advisor.explanation.vlanSupported',
    'advisor.explanation.vlanUnsupported',
    'advisor.explanation.budgetWithin',
    'advisor.explanation.budgetExceeded',
    // Caveats
    'advisor.caveat.highBaseLatencyIsIspRouting',
    'advisor.caveat.jitterRequiresDirectWiringCheck',
    'advisor.caveat.messageLossRequiresLocalCableVerification',
    'advisor.caveat.downlinkBufferbloatRequiresSqmRouter',
    'advisor.caveat.uplinkBufferbloatRequiresSqmRouter',
    'advisor.caveat.physicalLinkBottleneckRequiresCat5eOrBetter',
    'advisor.caveat.asymmetricUploadRequiresBandwidthLimiter',
    'advisor.caveat.dnsLatencyRequiresUpstreamResolverCheck',
    'advisor.caveat.intermittentLossRequiresPhysicalLinkAudit',
    'advisor.caveat.wirelessDegradationRequiresChannelInterferenceScan',
    'advisor.caveat.gamingDegradationRequiresSqmAndEthernet',
    'advisor.caveat.conferencingDegradationRequiresUploadSqm',
    // Category Names
    'advisor.category.router',
    'advisor.category.mesh-system',
    'advisor.category.access-point',
    'advisor.category.switch',
    'advisor.category.gateway',
  ];

  for (const locale of localeCodes) {
    it(`resolves all ${dynamicKeys.length} dynamic keys in locale '${locale}' without raw fallback`, () => {
      for (const key of dynamicKeys) {
        const resolved = getAdvisorText(key, locale);
        assert.ok(resolved && resolved.trim().length > 0, `Empty resolution for ${key} in ${locale}`);
        assert.notEqual(resolved, key, `Unresolved raw key ${key} in locale ${locale}`);
      }
    });
  }
});

describe('Stage 3.4 CP4 Localization Audit: Arabic & Urdu RTL Text Characteristics', () => {
  const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

  it('Arabic (ar) strings contain Arabic Unicode script', () => {
    const arKeys = Object.keys(ar.advisor) as Array<keyof typeof ar.advisor>;
    let arabicScriptCount = 0;

    for (const key of arKeys) {
      const text = ar.advisor[key];
      // Skip pure technical labels or placeholders if any
      if (arabicRegex.test(text)) {
        arabicScriptCount++;
      }
    }

    // Almost all keys should contain Arabic characters
    const ratio = arabicScriptCount / arKeys.length;
    assert.ok(ratio > 0.85, `Arabic text ratio too low: ${ratio} (${arabicScriptCount}/${arKeys.length})`);
  });

  it('Urdu (ur) strings contain Arabic/Urdu Unicode script', () => {
    const urKeys = Object.keys(ur.advisor) as Array<keyof typeof ur.advisor>;
    let urduScriptCount = 0;

    for (const key of urKeys) {
      const text = ur.advisor[key];
      if (arabicRegex.test(text)) {
        urduScriptCount++;
      }
    }

    const ratio = urduScriptCount / urKeys.length;
    assert.ok(ratio > 0.85, `Urdu text ratio too low: ${ratio} (${urduScriptCount}/${urKeys.length})`);
  });
});
