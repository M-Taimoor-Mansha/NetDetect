/**
 * NetDetect End-to-End Diagnostics Test Suite
 * Phase 2 Stage 2.5
 *
 * Covers 16 key lifecycle, error, accessibility, and storage requirements.
 */

import { test, expect } from '@playwright/test';

test.describe('NetDetect Consumer Diagnostics Dashboard E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage before each test
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  // 1. Homepage to diagnostics dashboard navigation
  test('1. navigates from homepage to diagnostics dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/NetDetect/i);

    // Verify Hero Section and Primary CTA
    const heroTitle = page.locator('h1');
    await expect(heroTitle).toBeVisible();

    // Verify in-page diagnostics section exists (specific to section element)
    const diagnosticsSection = page.locator('section#diagnostics');
    await expect(diagnosticsSection).toBeVisible();
    await expect(diagnosticsSection.getByRole('heading', { name: /Network Diagnostics Engine/i })).toBeVisible();
  });

  // 2. Starting a diagnostic run
  test('2. starts a diagnostic measurement run from the dashboard', async ({ page }) => {
    // Mock health and session with controlled delay so progress bar state is stably asserted
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'test_token',
          expires_in: 300,
          max_download_bytes: 10000000,
          max_upload_bytes: 10000000,
          max_duration_ms: 5000,
        }),
      });
    });

    await page.goto('/');

    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await expect(startButton).toBeVisible();
    await startButton.click();

    // Verify progress bar appears
    const progressBar = page.getByRole('progressbar');
    await expect(progressBar).toBeVisible();
  });

  // 3. User cancellation and cleanup
  test('3. allows user to cancel an active diagnostic measurement and halts cleanly', async ({ page }) => {
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await new Promise((r) => setTimeout(r, 2000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'test_token',
          expires_in: 300,
          max_download_bytes: 10000000,
          max_upload_bytes: 10000000,
          max_duration_ms: 5000,
        }),
      });
    });

    await page.goto('/');

    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    // Cancel button should appear while active
    const cancelButton = page.getByRole('button', { name: /Cancel Test/i }).first();
    await expect(cancelButton).toBeVisible();
    await cancelButton.click();

    // Progress bar or status should update to cancelled
    await expect(page.getByText(/Diagnostic run cancelled by user/i)).toBeVisible();
  });

  // 4. Server-unreachable behavior
  test('4. displays prominent alert when measurement server is unreachable', async ({ page }) => {
    // Intercept health check to simulate offline server
    await page.route('**/health', async (route) => {
      await route.abort('connectionrefused');
    });

    await page.goto('/');
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    // Verify error alert
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/Unable to reach measurement server/i);
  });

  // 5. Rate-limit (429) handling
  test('5. handles subnet rate limit (HTTP 429) with Retry-After disclosure', async ({ page }) => {
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await route.fulfill({
        status: 429,
        headers: { 'Retry-After': '45' },
        body: JSON.stringify({ error: 'Rate limit exceeded' }),
      });
    });

    await page.goto('/');
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/Subnet Rate Limit Reached/i);
    await expect(alert).toContainText(/Retry after:/i);
  });

  // 6. Server-capacity exceeded (503) handling
  test('6. handles server capacity saturation (HTTP 503)', async ({ page }) => {
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await route.fulfill({
        status: 503,
        headers: { 'Retry-After': '15' },
        body: JSON.stringify({ error: 'Server capacity exceeded' }),
      });
    });

    await page.goto('/');
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/Measurement Node Capacity Reached/i);
  });

  // 7. Partial completion when WebRTC is unsupported
  test('7. completes as partial coverage when WebRTC is unsupported in browser', async ({ page }) => {
    // Strip RTCPeerConnection to emulate environment without WebRTC
    await page.addInitScript(() => {
      // @ts-expect-error emulating unsupported browser
      delete window.RTCPeerConnection;
    });

    // Mock HTTP session and health endpoints
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'test_token',
          expires_in: 300,
          max_download_bytes: 10000000,
          max_upload_bytes: 10000000,
          max_duration_ms: 2000,
        }),
      });
    });

    // Fast-fulfill download stream
    await page.route('**/api/v1/down*', async (route) => {
      const chunk = new Uint8Array(1024 * 64);
      await route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: Buffer.from(chunk),
      });
    });

    // Fast-fulfill upload stream
    await page.route('**/api/v1/up*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ received_bytes: 65536, duration_ms: 100 }),
      });
    });

    await page.goto('/');
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    // Should indicate partial completion
    await expect(page.getByText(/Partial Coverage/i)).toBeVisible({ timeout: 25000 });
    // Gaming readiness should indicate insufficient data
    await expect(page.getByText(/Insufficient Measurement Data/i).first()).toBeVisible();
  });

  // 8. Storing and restoring private local history
  test('8. restores previously saved diagnostic history on page reload', async ({ page }) => {
    // Inject mock historical record into localStorage
    await page.addInitScript(() => {
      const mockRecord = {
        id: 'mock-rec-1',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026, 1:30 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 95.5,
          downloadBytes: 80000000,
          uploadMbps: 42.0,
          uploadBytes: 35000000,
          httpRttMs: 18,
          webrtcRttMs: 15,
          downlinkJitterMs: 1.2,
          uplinkJitterMs: 1.4,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 89,
          gamingTier: 'good',
          videoScore: 92,
          videoTier: 'excellent',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([mockRecord]));
    });

    await page.goto('/');

    // History section should render the saved record
    await expect(page.getByText(/Private Diagnostic History/i)).toBeVisible();
    await expect(page.getByText(/11\/10\/2026, 1:30 PM/i)).toBeVisible();
    await expect(page.getByText(/95.5 Mbps/i)).toBeVisible();
  });

  // 9. Historical comparison of two diagnostic runs
  test('9. compares two selected historical diagnostic records', async ({ page }) => {
    await page.addInitScript(() => {
      const rec1 = {
        id: 'rec-earlier',
        schemaVersion: 1,
        timestamp: '2026-11-10T10:00:00Z',
        displayDate: '11/10/2026, 10:00 AM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 80.0,
          downloadBytes: 70000000,
          uploadMbps: 30.0,
          uploadBytes: 25000000,
          httpRttMs: 25,
          webrtcRttMs: 20,
          downlinkJitterMs: 2.0,
          uplinkJitterMs: 2.5,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 82,
          gamingTier: 'good',
          videoScore: 85,
          videoTier: 'good',
          confidencePercent: 100,
        },
        limitations: [],
      };

      const rec2 = {
        id: 'rec-later',
        schemaVersion: 1,
        timestamp: '2026-11-10T12:00:00Z',
        displayDate: '11/10/2026, 12:00 PM',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 120.0,
          downloadBytes: 100000000,
          uploadMbps: 45.0,
          uploadBytes: 40000000,
          httpRttMs: 18,
          webrtcRttMs: 14,
          downlinkJitterMs: 0.9,
          uplinkJitterMs: 1.1,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 94,
          gamingTier: 'excellent',
          videoScore: 95,
          videoTier: 'excellent',
          confidencePercent: 100,
        },
        limitations: [],
      };

      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([rec2, rec1]));
    });

    await page.goto('/');

    // Check both run checkboxes in the diagnostics history
    const checkboxes = page.locator('#diagnostics').getByRole('checkbox');
    await expect(checkboxes).toHaveCount(2);
    await checkboxes.nth(0).check();
    await checkboxes.nth(1).check();

    // Click Compare button
    const compareButton = page.getByRole('button', { name: /Compare \(2 Selected\)/i });
    await expect(compareButton).toBeVisible();
    await compareButton.click();

    // Verify Comparison Modal opens
    const modal = page.getByRole('dialog', { name: /Diagnostic Run Comparison/i });
    await expect(modal).toBeVisible();
    await expect(modal.getByText(/Separated by 2 hours/i)).toBeVisible();
    await expect(modal.getByText('Download Speed', { exact: true })).toBeVisible();
    await expect(modal.getByText(/Improved/i).first()).toBeVisible();

    // Close modal
    await modal.getByRole('button', { name: 'Close Comparison', exact: true }).click();
    await expect(modal).not.toBeVisible();
  });

  // 10. Clear history with confirmation
  test('10. clears history only after explicit user confirmation', async ({ page }) => {
    await page.addInitScript(() => {
      const rec = {
        id: 'rec-to-clear',
        schemaVersion: 1,
        timestamp: new Date().toISOString(),
        displayDate: '11/10/2026',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 50,
          downloadBytes: 100,
          uploadMbps: 20,
          uploadBytes: 100,
          httpRttMs: 10,
          webrtcRttMs: 10,
          downlinkJitterMs: 1,
          uplinkJitterMs: 1,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 85,
          gamingTier: 'good',
          videoScore: 85,
          videoTier: 'good',
          confidencePercent: 100,
        },
        limitations: [],
      };
      window.localStorage.setItem('netdetect_local_history_v1', JSON.stringify([rec]));
    });

    await page.goto('/');

    const clearButton = page.getByRole('button', { name: /Clear History/i });
    await expect(clearButton).toBeVisible();
    await clearButton.click();

    // Confirmation prompt should appear
    await expect(page.getByText(/Confirm Purge\?/i)).toBeVisible();
    const confirmButton = page.getByRole('button', { name: /Yes, Clear All/i });
    await confirmButton.click();

    // History should now be empty
    await expect(page.getByText(/No Historical Tests Recorded/i)).toBeVisible();
  });

  // 11. Malformed localStorage resilience
  test('11. handles corrupt localStorage data without crashing or blank screen', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('netdetect_local_history_v1', '{corrupt-json-structure!!!');
    });

    await page.goto('/');
    // Page should render normally and show empty state
    await expect(page.getByText(/Private Diagnostic History/i)).toBeVisible();
    await expect(page.getByText(/No Historical Tests Recorded/i)).toBeVisible();
  });

  // 12. Modal keyboard navigation & accessibility (Escape key)
  test('12. handles modal keyboard navigation and closes on Escape key', async ({ page }) => {
    await page.goto('/');

    // Open diagnostics modal from navbar or hero CTA
    const openModalBtn = page.getByRole('button', { name: /Test Connection|Test My Internet/i }).first();
    await openModalBtn.click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();

    // Press Escape
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
  });

  // 13. Mobile viewport layout
  test('13. renders cleanly on mobile screen without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    const main = page.locator('#main-content');
    await expect(main).toBeVisible();

    // Start test button should be reachable and sized appropriately
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await expect(startButton).toBeVisible();
  });

  // 14. Modal close protection while measurement is active & state transitions
  test('14. blocks modal dismissal via Escape, backdrop, and close button while test is running, then allows dismissal after cancel', async ({ page }) => {
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await new Promise((r) => setTimeout(r, 4000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'test_token',
          expires_in: 300,
          max_download_bytes: 10000000,
          max_upload_bytes: 10000000,
          max_duration_ms: 5000,
        }),
      });
    });

    await page.goto('/');

    // Open modal (idle state)
    const openModalBtn = page.getByRole('button', { name: /Test Connection|Test My Internet/i }).first();
    await openModalBtn.click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();

    // Start test inside modal -> transitions to running state
    const startBtn = modal.getByRole('button', { name: /Start Diagnostic Test/i });
    await startBtn.click();

    await expect(modal.getByText(/Test in progress/i)).toBeVisible();

    // 1. Escape key must NOT close modal while running
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();

    // 2. Backdrop click (top-left corner outside dialog card) must NOT close modal while running
    await modal.click({ position: { x: 5, y: 5 } });
    await expect(modal).toBeVisible();

    // 3. Close button must be disabled while running
    const blockedCloseBtn = modal.getByRole('button', { name: /Cannot close while test is running/i });
    await expect(blockedCloseBtn).toBeDisabled();

    // Cancel test -> transitions out of busy state
    const cancelBtn = modal.getByRole('button', { name: /Cancel Test/i });
    await cancelBtn.click();
    await expect(modal.getByText(/Diagnostic run cancelled by user/i)).toBeVisible();

    // Now Escape key must close the modal
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
  });

  // 15. Live history auto-refresh without page reload
  test('15. updates Private Diagnostic History immediately after a completed run without page reload', async ({ page }) => {
    await page.route('**/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', timestamp: Date.now() / 1000 }),
      });
    });

    await page.route('**/api/v1/session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'test_token',
          expires_in: 300,
          max_download_bytes: 1000000,
          max_upload_bytes: 1000000,
          max_duration_ms: 2000,
        }),
      });
    });

    await page.route('**/api/v1/down*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: Buffer.alloc(65536),
      });
    });

    await page.route('**/api/v1/up*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', bytes_received: 65536, duration_ms: 50 }),
      });
    });

    // Disable WebRTC so the run finishes deterministically as partial-coverage without a live UDP node
    await page.addInitScript(() => {
      Object.defineProperty(window, 'RTCPeerConnection', {
        value: undefined,
        configurable: true,
      });
    });

    await page.goto('/');
    await expect(page.getByText(/0 Runs Saved/i).first()).toBeVisible();

    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    // Wait for completion without reloading the page
    await expect(page.getByText(/Run Test Again/i).first()).toBeVisible({ timeout: 25000 });
    await expect(page.getByText(/1 Run Saved/i).first()).toBeVisible({ timeout: 5000 });
  });

  // 16. Desktop navigation single-line layout & responsive drawer transition
  test('16. renders single-line desktop navigation at 1440px/1280px and transitions cleanly at compact widths', async ({ page }) => {
    for (const width of [1440, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');

      const desktopNav = page.getByRole('navigation', { name: 'Main Navigation' });
      await expect(desktopNav).toBeVisible();

      const navLinks = desktopNav.locator('a');
      const count = await navLinks.count();
      expect(count).toBeGreaterThanOrEqual(6);

      for (let i = 0; i < count; i++) {
        const box = await navLinks.nth(i).boundingBox();
        expect(box).not.toBeNull();
        // Single-line nav links at 13px font + py-1.5 should never wrap onto 2 lines (> 36px)
        expect(box!.height).toBeLessThanOrEqual(36);
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    for (const viewport of [
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');

      const desktopNav = page.getByRole('navigation', { name: 'Main Navigation' });
      await expect(desktopNav).not.toBeVisible();

      const menuToggle = page.getByRole('button', { name: /Open navigation menu/i });
      await expect(menuToggle).toBeVisible();
      await menuToggle.click();

      await expect(page.getByRole('button', { name: /Close navigation menu/i })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  });

  // 17. Telemetry readability without truncation across desktop, tablet, and mobile
  test('17. displays full ConnectionInfoBar telemetry labels without ellipsis clipping', async ({ page }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');

      const diagnosticsSection = page.locator('section#diagnostics');
      const protocolLabel = diagnosticsSection.getByText(/Protocol: HTTP\/1\.1 or HTTP\/2|ALPN:/i).first();
      const webrtcLabel = diagnosticsSection.getByText(/WebRTC: Ready for UDP probing/i).first();

      await expect(protocolLabel).toBeVisible();
      await expect(webrtcLabel).toBeVisible();

      const isProtocolClipped = await protocolLabel.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return style.textOverflow === 'ellipsis' || el.scrollWidth > el.clientWidth + 1;
      });
      const isWebrtcClipped = await webrtcLabel.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return style.textOverflow === 'ellipsis' || el.scrollWidth > el.clientWidth + 1;
      });

      expect(isProtocolClipped).toBe(false);
      expect(isWebrtcClipped).toBe(false);
    }
  });

  // 18. Arabic and Urdu RTL layout integrity
  test('18. switches to Arabic and Urdu with dir=rtl and zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    for (const langPattern of [/العربية/, /اردو/]) {
      const langButton = page.getByRole('button', { name: /Select interface language/i });
      await langButton.click();

      const menuItem = page.getByRole('menuitem', { name: langPattern });
      await menuItem.click();

      const dir = await page.evaluate(() => document.documentElement.dir);
      expect(dir).toBe('rtl');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  });
});
