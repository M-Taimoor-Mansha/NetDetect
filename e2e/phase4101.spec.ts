import { test, expect } from '@playwright/test';

test.describe('Phase 4.10.1: Advisor Cross-Section & Topology JSON Import/Export', () => {
  test('1. Diagnostic findings flow into Smart Equipment Advisor recommendations', async ({ page }) => {
    await page.goto('/');

    // Elevated RTT + jitter + packet loss triggers realtime-gaming-constraints (high-confidence)
    const mockGamingConstraintsReport = {
      id: 'rep-e2e-4101',
      timestamp: new Date().toISOString(),
      nodeUrl: 'https://node.example.test',
      overallStatus: 'completed',
      httpRtt: {
        rttMs: 95,
        endpoint: 'https://node.example.test/health',
        sampleCount: 10,
        status: 'ok',
      },
      download: {
        mbps: 120.5,
        peakMbps: 135.0,
        bytesReceived: 65_000_000,
        quotaReached: false,
        method: 'fetch',
        status: 'completed',
      },
      upload: {
        mbps: 28.0,
        peakMbps: 32.0,
        bytesAcknowledged: 18_000_000,
        quotaReached: false,
        method: 'fetch',
        status: 'completed',
      },
      webrtc: {
        supported: true,
        statusText: 'Connected (Direct UDP srflx)',
        isDirectUdp: true,
        transportType: 'udp-srflx',
        rtt: {
          min: 82,
          median: 92,
          max: 115,
          sampleCount: 30,
          samples: [88, 92, 95, 86, 94],
        },
        jitter: {
          rfc3550FilteredJitterMs: 18.5,
          maxSpikeMs: 32.0,
          sampleCount: 30,
          isTabBackgrounded: false,
        },
        packetLoss: {
          downlinkReceived: 97,
          downlinkExpected: 100,
          downlinkLossPercent: 3.0,
          uplinkReceived: 98,
          uplinkExpected: 100,
          uplinkLossPercent: 2.0,
          isTabBackgrounded: false,
        },
      },
      bufferbloat: null,
      limitations: [],
    };

    await page.evaluate((report) => {
      window.dispatchEvent(new CustomEvent('nd:set-diagnostic-report', { detail: report }));
    }, mockGamingConstraintsReport);

    const equipment = page.locator('#equipment');
    await equipment.scrollIntoViewIfNeeded();

    const advisorTab = equipment.getByRole('button', { name: /Smart Equipment Advisor/i });
    await advisorTab.click();

    // Walk through 4-step wizard with defaults and submit
    const routerCard = equipment.getByRole('button', { name: /Router/i }).first();
    await expect(routerCard).toBeVisible({ timeout: 10000 });
    await routerCard.click();

    await equipment.getByRole('button', { name: /Continue|Next/i }).click();
    await equipment.getByRole('button', { name: /Continue|Next/i }).click();
    await equipment.getByRole('button', { name: /Continue|Next/i }).click();
    await equipment.getByRole('button', { name: /Generate Recommendations|Calculate/i }).click();

    // Diagnostic corroboration panel should reflect the injected realtime-gaming-constraints finding
    await expect(equipment.locator('#corroboration-heading')).toBeVisible({ timeout: 10000 });
    await expect(equipment.getByText('realtime-gaming-constraints')).toBeVisible();
  });

  test('2. Topology JSON export and validated import with confirmation', async ({ page }) => {
    await page.goto('/');

    const equipment = page.locator('#equipment');
    await equipment.scrollIntoViewIfNeeded();
    await equipment.getByRole('button', { name: /Topology & Inventory/i }).click();

    // Open Storage Settings dialog
    const storageBtn = page.getByRole('button', { name: /Storage:/i });
    await expect(storageBtn).toBeVisible({ timeout: 10000 });
    await storageBtn.click();

    // Export JSON button triggers download
    const exportBtn = page.getByRole('button', { name: /Export topology JSON/i });
    await expect(exportBtn).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      exportBtn.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^netdetect-topology-\d{4}-\d{2}-\d{2}\.json$/);

    const validProvenance = { source: 'manual', confidence: 'user-stated' };

    // Test invalid self-loop rejection via file input
    const fileInput = page.locator('input[type="file"][aria-label="Select topology JSON file"]');
    await fileInput.setInputFiles({
      name: 'bad-self-loop.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schemaVersion: 1,
          savedAt: new Date().toISOString(),
          devices: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              name: 'Test Gateway',
              category: 'router',
              isGateway: true,
              evidenceState: 'user-confirmed',
              interfaces: [],
              network: {},
              provenance: validProvenance,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          links: [
            {
              id: '22222222-2222-4222-8222-222222222222',
              sourceDeviceId: '11111111-1111-4111-8111-111111111111',
              targetDeviceId: '11111111-1111-4111-8111-111111111111',
              medium: 'ethernet',
              relationshipType: 'physical-cable',
            },
          ],
        })
      ),
    });

    await expect(page.getByRole('alert')).toContainText(/self-loop/i);

    // Now import a valid 2-device topology and confirm
    await fileInput.setInputFiles({
      name: 'valid-topology.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schemaVersion: 1,
          savedAt: new Date().toISOString(),
          devices: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              name: 'Imported Gateway',
              category: 'router',
              isGateway: true,
              evidenceState: 'user-confirmed',
              interfaces: [],
              network: {},
              provenance: validProvenance,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            {
              id: '33333333-3333-4333-8333-333333333333',
              name: 'Imported Switch',
              category: 'switch',
              isGateway: false,
              evidenceState: 'user-confirmed',
              interfaces: [],
              network: {},
              provenance: validProvenance,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          links: [
            {
              id: '44444444-4444-4444-8444-444444444444',
              sourceDeviceId: '11111111-1111-4111-8111-111111111111',
              targetDeviceId: '33333333-3333-4333-8333-333333333333',
              medium: 'ethernet',
              relationshipType: 'physical-cable',
            },
          ],
        })
      ),
    });

    await expect(page.getByText(/Ready to import valid-topology\.json/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirm Import/i }).click();
    await expect(page.getByText(/2 devices/i).first()).toBeVisible();
  });
});
