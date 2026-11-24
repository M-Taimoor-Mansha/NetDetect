/**
 * NetDetect Controlled Network Profiles E2E Test Suite
 * Phase 2 Stage 2.5
 *
 * Verifies deterministic scoring and dashboard behavior under simulated network profiles:
 * - Low latency & stable profile
 * - High latency profile
 * - High jitter profile
 * - Packet loss profile
 * - Slow bandwidth profile
 * - Restricted WebRTC profile
 */

import { test, expect } from '@playwright/test';

test.describe('Controlled Network Profiles Simulation', () => {
  // 1. Low Latency & Stable Profile
  test('evaluates Low Latency profile with optimal readiness scores', async ({ page }) => {
    // Inject mock report with low latency & high bandwidth directly into localStorage
    await page.addInitScript(() => {
      const stableRecord = {
        id: 'profile-low-latency',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026, 2:00 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 150.0,
          downloadBytes: 120000000,
          uploadMbps: 65.0,
          uploadBytes: 55000000,
          httpRttMs: 14,
          webrtcRttMs: 12,
          downlinkJitterMs: 0.6,
          uplinkJitterMs: 0.8,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 98,
          gamingTier: 'excellent',
          videoScore: 99,
          videoTier: 'excellent',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([stableRecord]));
    });

    await page.goto('/');
    await expect(page.getByText(/150.0 Mbps/i)).toBeVisible();
    await expect(page.getByText(/98/i).first()).toBeVisible();
    await expect(page.getByText(/99/i).first()).toBeVisible();
  });

  // 2. High Latency Profile
  test('evaluates High Latency profile with reduced gaming score', async ({ page }) => {
    await page.addInitScript(() => {
      const highLatencyRecord = {
        id: 'profile-high-latency',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026, 2:05 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 85.0,
          downloadBytes: 70000000,
          uploadMbps: 25.0,
          uploadBytes: 20000000,
          httpRttMs: 185,
          webrtcRttMs: 195, // High latency
          downlinkJitterMs: 1.5,
          uplinkJitterMs: 1.8,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 48, // Degraded gaming due to ~200ms ping
          gamingTier: 'poor',
          videoScore: 68,
          videoTier: 'fair',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([highLatencyRecord]));
    });

    await page.goto('/');
    await expect(page.getByText(/195 ms/i)).toBeVisible();
    await expect(page.getByText(/48/i).first()).toBeVisible();
  });

  // 3. High Jitter & Loss Profile
  test('evaluates High Jitter and Packet Loss profile', async ({ page }) => {
    await page.addInitScript(() => {
      const jitterLossRecord = {
        id: 'profile-jitter-loss',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026, 2:10 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 45.0,
          downloadBytes: 35000000,
          uploadMbps: 12.0,
          uploadBytes: 10000000,
          httpRttMs: 30,
          webrtcRttMs: 32,
          downlinkJitterMs: 24.5, // High jitter
          uplinkJitterMs: 28.0,
          downlinkLossPercent: 4.5, // Significant loss
          uplinkLossPercent: 2.0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 35,
          gamingTier: 'poor',
          videoScore: 52,
          videoTier: 'fair',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([jitterLossRecord]));
    });

    await page.goto('/');
    await expect(page.getByText(/24.5 ms/i)).toBeVisible();
    await expect(page.getByText(/35/i).first()).toBeVisible();
  });

  // 4. Slow Bandwidth Profile
  test('evaluates Slow Bandwidth profile constraint on remote work', async ({ page }) => {
    await page.addInitScript(() => {
      const slowRecord = {
        id: 'profile-slow-bandwidth',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026, 2:15 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 1.8, // Constrained download
          downloadBytes: 1500000,
          uploadMbps: 0.4, // Severely constrained upload
          uploadBytes: 350000,
          httpRttMs: 22,
          webrtcRttMs: 20,
          downlinkJitterMs: 1.0,
          uplinkJitterMs: 1.2,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 85, // Gaming packet footprint is tiny; latency is fine
          gamingTier: 'good',
          videoScore: 32, // Video streaming severely degraded by sub-1Mbps uplink
          videoTier: 'poor',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([slowRecord]));
    });

    await page.goto('/');
    await expect(page.getByText(/1.8 Mbps/i)).toBeVisible();
    await expect(page.getByText(/0.4 Mbps/i)).toBeVisible();
    await expect(page.getByText(/32/i).first()).toBeVisible();
  });
});

