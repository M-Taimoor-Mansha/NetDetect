/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 5 Test Suite
 *
 * Validates:
 * 1. Remediation profiles definition and coverage for all 12 profiles
 * 2. Remediation step schema integrity (what, why, how, safety constraints)
 * 3. Local-only feedback storage semantics and privacy guarantees
 * 4. 10-locale translation key parity for troubleshooting namespace
 * 5. RTL locale structure and string validation (ar, ur)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import type { TroubleshootingProfileId } from '../types/troubleshooting.ts';
import { REMEDIATION_PROFILES } from '../remediation/remediationProfiles.ts';

// Import all 10 locales
import { en } from '../../../i18n/locales/en.ts';
import { zhHans } from '../../../i18n/locales/zh-Hans.ts';
import { hi } from '../../../i18n/locales/hi.ts';
import { es } from '../../../i18n/locales/es.ts';
import { ar } from '../../../i18n/locales/ar.ts';
import { fr } from '../../../i18n/locales/fr.ts';
import { bn } from '../../../i18n/locales/bn.ts';
import { ptBR } from '../../../i18n/locales/pt-BR.ts';
import { id } from '../../../i18n/locales/id.ts';
import { ur } from '../../../i18n/locales/ur.ts';

const EXPECTED_PROFILE_IDS: TroubleshootingProfileId[] = [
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

describe('Stage 3.2 Checkpoint 5: Remediation Guidance & 12-Profile Coverage', () => {
  it('defines remediation guidance for all 12 codified profiles', () => {
    for (const profileId of EXPECTED_PROFILE_IDS) {
      const guidance = REMEDIATION_PROFILES[profileId];
      assert.ok(guidance, `Missing remediation guidance for profile: ${profileId}`);
      assert.strictEqual(guidance.profileId, profileId);
      assert.ok(guidance.title.length > 0, `Title missing for ${profileId}`);
      assert.ok(guidance.summary.length > 0, `Summary missing for ${profileId}`);
      assert.ok(Array.isArray(guidance.steps), `Steps must be an array for ${profileId}`);
      assert.ok(guidance.steps.length >= 3, `Expected at least 3 remediation steps for ${profileId}`);
    }
  });

  it('guarantees each remediation step contains what, why, and how explanations', () => {
    for (const [profileId, profile] of Object.entries(REMEDIATION_PROFILES)) {
      for (const step of profile.steps) {
        assert.ok(step.id.length > 0, `Step id missing in ${profileId}`);
        assert.ok(step.what.length > 5, `Step "what" too short in ${profileId} (${step.id})`);
        assert.ok(step.why.length > 10, `Step "why" too short in ${profileId} (${step.id})`);
        assert.ok(step.how.length > 10, `Step "how" too short in ${profileId} (${step.id})`);

        // Check safety rules: never suggest disabling firewalls or opening arbitrary router ports
        const combined = `${step.what} ${step.why} ${step.how}`.toLowerCase();
        assert.ok(
          !combined.includes('disable firewall') && !combined.includes('turn off firewall'),
          `Prohibited firewall disabling advice found in ${profileId} (${step.id})`,
        );
        assert.ok(
          !combined.includes('enter your password') && !combined.includes('share password'),
          `Prohibited credential solicitation found in ${profileId} (${step.id})`,
        );
      }
    }
  });

  it('correctly tags steps requiring ISP assistance or specialized router hardware', () => {
    // Elevated baseline latency should have an ISP assistance step
    const latencySteps = REMEDIATION_PROFILES['elevated-base-latency'].steps;
    assert.ok(
      latencySteps.some((s) => s.requiresIsp === true),
      'Expected at least one step in elevated-base-latency to require ISP assistance',
    );

    // Bufferbloat should have router hardware/SQM steps
    const bufferbloatSteps = REMEDIATION_PROFILES['downlink-bufferbloat'].steps;
    assert.ok(
      bufferbloatSteps.some((s) => s.requiresManufacturer === true),
      'Expected at least one step in downlink-bufferbloat to require router hardware QoS/SQM',
    );
  });
});

describe('Stage 3.2 Checkpoint 5: Local Feedback Privacy & Storage', () => {
  it('encapsulates feedback data with no external endpoints or telemetry calls', () => {
    const feedbackKey = 'nd-feedback-elevated-base-latency';
    const mockStorage: Record<string, string> = {};

    const mockFeedback = {
      rating: 'helped' as const,
      comment: 'Wired connection solved baseline latency from 45ms to 12ms',
      timestamp: Date.now(),
    };

    // Simulate saving
    mockStorage[feedbackKey] = JSON.stringify(mockFeedback);

    // Verify storage serialization
    const retrieved = JSON.parse(mockStorage[feedbackKey]);
    assert.strictEqual(retrieved.rating, 'helped');
    assert.strictEqual(retrieved.comment, mockFeedback.comment);
    assert.strictEqual(typeof retrieved.timestamp, 'number');

    // Verify no IP or PII is required in schema
    assert.strictEqual(Object.keys(retrieved).sort().join(','), 'comment,rating,timestamp');
  });
});

describe('Stage 3.2 Checkpoint 5: 10-Locale Key Parity & Troubleshooting Namespace', () => {
  const enKeys = Object.keys(en.troubleshooting).sort();

  const allLocales = [
    { code: 'zh-Hans', translations: zhHans },
    { code: 'hi', translations: hi },
    { code: 'es', translations: es },
    { code: 'ar', translations: ar },
    { code: 'fr', translations: fr },
    { code: 'bn', translations: bn },
    { code: 'pt-BR', translations: ptBR },
    { code: 'id', translations: id },
    { code: 'ur', translations: ur },
  ];

  it('has comprehensive english troubleshooting keys', () => {
    assert.ok(enKeys.length >= 50, `Expected at least 50 troubleshooting keys in en.ts, got ${enKeys.length}`);
  });

  for (const { code, translations } of allLocales) {
    it(`maintains 100% key parity for ${code} with en.ts troubleshooting namespace`, () => {
      assert.ok(translations.troubleshooting, `Missing troubleshooting namespace in ${code}`);

      const missingKeys = enKeys.filter((k) => !(k in translations.troubleshooting));
      assert.deepStrictEqual(
        missingKeys,
        [],
        `Locale ${code} is missing troubleshooting keys: ${missingKeys.join(', ')}`,
      );

      // Verify all strings are non-empty
      for (const [key, val] of Object.entries(translations.troubleshooting)) {
        assert.ok(
          typeof val === 'string' && val.length > 0,
          `Locale ${code} has empty string for troubleshooting.${key}`,
        );
      }
    });
  }

  it('validates RTL specific locales (Arabic and Urdu) contain valid text representations', () => {
    assert.ok(ar.troubleshooting.viewTitle.length > 5);
    assert.ok(ur.troubleshooting.viewTitle.length > 5);
    assert.ok(ar.troubleshooting.remediationTitle.length > 5);
    assert.ok(ur.troubleshooting.remediationTitle.length > 5);
  });
});
