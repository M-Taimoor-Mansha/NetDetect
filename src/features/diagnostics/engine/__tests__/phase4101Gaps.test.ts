import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { en } from '../../../../i18n/locales/en.ts';
import { resolveTroubleshootingKey } from '../../../troubleshooting/i18n/troubleshootingLabels.ts';
import { extractDiagnosticEvidence } from '../../../troubleshooting/engine/evidenceExtractor.ts';
import { DeterministicDecisionEngine } from '../../../troubleshooting/engine/decisionEngine.ts';
import { ALL_TROUBLESHOOTING_PROFILES } from '../../../troubleshooting/rules/profileDefinitions.ts';
import type { NormalizedSourceTelemetry } from '../../../troubleshooting/types/troubleshooting.ts';
import { exportTopologyJson, importTopologyJson } from '../../../topology/services/inventoryStorage.ts';
import { createInventoryDevice } from '../../../topology/models/deviceFactory.ts';
import { createTopologyLink } from '../../../topology/models/linkModeler.ts';

function makeBaseTelemetry(): NormalizedSourceTelemetry {
  return {
    reportId: 'rep-symptom-test',
    evaluatedAt: new Date().toISOString(),
    overallStatus: 'completed',
    isRunCancelled: false,
    httpRtt: { rttMs: 18, status: 'ok', reliability: 'reliable' },
    download: {
      sustainedMbps: 250,
      peakMbps: 280,
      bytesReceived: 50_000_000,
      quotaReached: false,
      status: 'completed',
      reliability: 'reliable',
    },
    upload: {
      sustainedMbps: 120,
      peakMbps: 130,
      bytesAcknowledged: 20_000_000,
      quotaReached: false,
      status: 'completed',
      reliability: 'reliable',
    },
    webrtc: {
      supported: true,
      transportType: 'udp-srflx',
      isDirectUdp: true,
      statusText: 'connected',
      reliability: 'reliable',
      rtt: { medianMs: 15, stddevMs: 2, sampleCount: 30, reliability: 'reliable' },
      jitter: { rfc3550FilteredJitterMs: 2, maxSpikeMs: 4, sampleCount: 30, isTabBackgrounded: false, reliability: 'reliable' },
      messageLoss: { lossPercent: 0, expectedCount: 50, receivedCount: 50, lostCount: 0, isTabBackgrounded: false, reliability: 'reliable' },
    },
    bufferbloat: {
      measured: true,
      reliability: 'reliable',
      overallGrade: 'A',
      worstCaseDeltaMs: 5,
      downloadPhase: {
        measured: true,
        deltaMedianMs: 5,
        deltaP90Ms: 8,
        quotaReached: false,
        serverCongested: false,
        tabBackgrounded: false,
        sampleCount: 30,
        reliability: 'reliable',
      },
      uploadPhase: {
        measured: true,
        deltaMedianMs: 4,
        deltaP90Ms: 6,
        quotaReached: false,
        serverCongested: false,
        tabBackgrounded: false,
        sampleCount: 30,
        reliability: 'reliable',
      },
    },
    environment: {
      dnsLookupMs: 10,
      isDnsTimingCached: false,
    },
  };
}

describe('Phase 4.10.1 Functional Gaps & Regression Hardening', () => {
  it('resolves troubleshooting.* keys into human-readable labels without leaking raw keys', () => {
    const resolved = resolveTroubleshootingKey('troubleshooting.evidence.http_rtt.label', en);
    assert.equal(resolved.includes('troubleshooting.'), false);
    assert.ok(resolved.length > 0);

    const fallback = resolveTroubleshootingKey('troubleshooting.reasons.some_future_reason_slug', en);
    assert.equal(fallback.includes('troubleshooting.'), false);
    assert.equal(fallback, 'Some Future Reason Slug');
  });

  it('extracts supported reportedSymptom as user-reported provenance and ignores unsupported values', () => {
    const telemetry = makeBaseTelemetry();

    const withValid = extractDiagnosticEvidence(telemetry, {
      userContext: { reportedSymptom: 'gaming-lag' },
    });
    const symptomItem = withValid.items.find((i) => i.metricKey === 'user.reported_symptom');
    assert.ok(symptomItem);
    assert.equal(symptomItem.origin, 'user-reported');
    assert.equal(symptomItem.measuredValueFormatted, 'gaming-lag');

    const withUnsupported = extractDiagnosticEvidence(telemetry, {
      userContext: { reportedSymptom: 'unsupported-symptom' as never },
    });
    assert.equal(withUnsupported.items.some((i) => i.metricKey === 'user.reported_symptom'), false);

    const withMissing = extractDiagnosticEvidence(telemetry, {});
    assert.equal(withMissing.items.some((i) => i.metricKey === 'user.reported_symptom'), false);
  });

  it('never forces a diagnosis from reportedSymptom alone when measured metrics are healthy', () => {
    const engine = new DeterministicDecisionEngine();
    const telemetry = makeBaseTelemetry();
    const evidence = extractDiagnosticEvidence(telemetry, {
      userContext: { reportedSymptom: 'gaming-lag' },
    });
    const gamingProfile = ALL_TROUBLESHOOTING_PROFILES.find(
      (p) => p.profileId === 'realtime-gaming-constraints'
    );
    assert.ok(gamingProfile);

    const result = engine.evaluateProfile(gamingProfile, evidence);
    assert.equal(result.isActionable, false);
  });

  it('rejects self-loops and duplicate links in importTopologyJson while preserving valid cycles', () => {
    const devProv = { source: 'manual' as const, confidence: 'user-stated' as const };
    const linkProv = { source: 'manual' as const, confidence: 'confirmed-by-user' as const };

    const d1 = createInventoryDevice({ name: 'Router', category: 'router', isGateway: true, provenance: devProv });
    const d2 = createInventoryDevice({ name: 'Switch A', category: 'switch', provenance: devProv });
    const d3 = createInventoryDevice({ name: 'Switch B', category: 'switch', provenance: devProv });

    const l1 = createTopologyLink({ sourceDeviceId: d1.id, targetDeviceId: d2.id, medium: 'ethernet', relationshipType: 'physical-cable', provenance: linkProv });
    const l2 = createTopologyLink({ sourceDeviceId: d2.id, targetDeviceId: d3.id, medium: 'ethernet', relationshipType: 'physical-cable', provenance: linkProv });
    const l3 = createTopologyLink({ sourceDeviceId: d3.id, targetDeviceId: d1.id, medium: 'ethernet', relationshipType: 'physical-cable', provenance: linkProv });

    // Valid 3-node cycle should import cleanly
    const cycleJson = exportTopologyJson([d1, d2, d3], [l1, l2, l3]);
    const importedCycle = importTopologyJson(cycleJson);
    assert.equal(importedCycle.devices.length, 3);
    assert.equal(importedCycle.links.length, 3);

    // Self-loop should be rejected
    const selfLoopPayload = JSON.parse(cycleJson);
    selfLoopPayload.links.push({ ...l1, id: 'self-loop-1', sourceDeviceId: d1.id, targetDeviceId: d1.id });
    assert.throws(() => importTopologyJson(JSON.stringify(selfLoopPayload)), /self-loop/i);

    // Duplicate identical link should be rejected
    const dupLinkPayload = JSON.parse(cycleJson);
    dupLinkPayload.links.push({ ...l1, id: 'dup-link-1' });
    assert.throws(() => importTopologyJson(JSON.stringify(dupLinkPayload)), /Duplicate identical link/i);
  });
});
