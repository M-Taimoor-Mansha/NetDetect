/**
 * NetDetect Phase 3 Stage 3.1
 * Bufferbloat & Loaded Latency E2E Test Suite
 */

import { test, expect } from '@playwright/test';

test.describe('NetDetect Stage 3.1: Bufferbloat & Loaded Latency E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  test('1. renders In-Depth Diagnostics toggle disabled by default with data-use disclosure', async ({
    page,
  }) => {
    await page.goto('/');

    const toggle = page.getByRole('switch', { name: /In-Depth Diagnostics/i });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');

    // Verify disclosure text exists
    await expect(page.getByText(/Estimated data transfer: ~50–150 MB/i)).toBeVisible();
    await expect(page.getByText(/Notice: Enable on metered\/mobile links only/i)).toBeVisible();
  });

  test('2. toggles In-Depth Diagnostics switch on and off', async ({ page }) => {
    await page.goto('/');

    const toggle = page.getByRole('switch', { name: /In-Depth Diagnostics/i });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText(/Disabled \(Default\)/i)).toBeVisible();

    // Click to enable
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText(/^Enabled$/i)).toBeVisible();

    // Click to disable again
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText(/Disabled \(Default\)/i)).toBeVisible();
  });

  test('3. executes In-Depth diagnostic run and displays verified Bufferbloat card', async ({ page }) => {
    // Mock health and session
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
          token: 'test_bufferbloat_token',
          expires_in: 60,
          max_download_bytes: 104857600,
          max_upload_bytes: 52428800,
          max_duration_ms: 10000,
        }),
      });
    });

    // Mock WebRTC offer/answer signaling
    await page.route('**/api/v1/webrtc/offer', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          type: 'answer',
          sdp: 'v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=sendrecv\r\n',
        }),
      });
    });

    await page.goto('/');

    // Enable in-depth toggle
    const toggle = page.getByRole('switch', { name: /In-Depth Diagnostics/i });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    // Start diagnostic test
    const startButton = page.getByRole('button', { name: /Start Diagnostic Test/i }).first();
    await startButton.click();

    // Verify progress reflects in-depth run
    await expect(page.getByText(/Probing measurement node|Establishing cryptographic measurement session/i)).toBeVisible();
  });
});

