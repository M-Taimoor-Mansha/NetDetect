/**
 * NetDetect Phase 3 Stage 3.5 Checkpoint 3
 * Interactive Topology Mapper & Device Management E2E Test Suite
 *
 * Validates:
 * 1. Topology & Inventory tab renders within Equipment section
 * 2. SVG Topology Canvas renders with interactive nodes and edges
 * 3. View Switcher toggles between Topology Canvas and Device Inventory Table
 * 4. Device Inventory Table allows searching and filtering devices
 * 5. Add Device button opens DeviceEditorModal and cancels cleanly
 * 6. WebRTC ICE Probe panel toggles and displays privacy disclosure
 * 7. Storage Settings dialog opens and shows local privacy preferences
 */

import { test, expect } from '@playwright/test';

test.describe('NetDetect Stage 3.5 Checkpoint 3: Topology & Inventory Mapper E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
    await page.goto('/');
  });

  async function openTopologyTab(page: Parameters<Parameters<typeof test>[1]>[0]['page']) {
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });

    const topologyTab = page.getByRole('button', { name: /Topology & Inventory/i });
    await expect(topologyTab).toBeVisible({ timeout: 10000 });
    await topologyTab.click();
  }

  test('1. Topology & Inventory tab is accessible and activates on click', async ({ page }) => {
    await openTopologyTab(page);

    // Canvas view button or Add Device button should be visible
    const addDeviceBtn = page.getByRole('button', { name: /Add Device/i }).first();
    await expect(addDeviceBtn).toBeVisible({ timeout: 8000 });
  });

  test('2. Canvas View renders SVG topology map with sample devices', async ({ page }) => {
    await openTopologyTab(page);

    // Canvas SVG should be present with aria-label
    const svgCanvas = page.locator('svg[aria-label="Topology Canvas"]');
    await expect(svgCanvas).toBeVisible({ timeout: 8000 });

    // Node labels should be visible on canvas
    await expect(page.locator('svg text').filter({ hasText: /Home Gateway/i }).first()).toBeVisible();
    await expect(page.locator('svg text').filter({ hasText: /Living Room/i }).first()).toBeVisible();
  });

  test('3. View Switcher toggles between Canvas and Inventory Table', async ({ page }) => {
    await openTopologyTab(page);

    // Find table view toggle button
    const tableViewBtn = page.getByRole('button', { name: /Device Inventory Table/i });
    await expect(tableViewBtn).toBeVisible();
    await tableViewBtn.click();

    // In table view, search input should appear
    const searchInput = page.getByPlaceholder('Search devices by name, IP, MAC, hostname, or category...');
    await expect(searchInput).toBeVisible();

    // Switch back to Canvas View
    const canvasViewBtn = page.getByRole('button', { name: /Topology Canvas/i });
    await expect(canvasViewBtn).toBeVisible();
    await canvasViewBtn.click();

    // Canvas SVG is visible again
    const svgCanvas = page.locator('svg[aria-label="Topology Canvas"]');
    await expect(svgCanvas).toBeVisible();
  });

  test('4. Table view allows searching and filtering devices', async ({ page }) => {
    await openTopologyTab(page);

    // Switch to Table View
    await page.getByRole('button', { name: /Device Inventory Table/i }).click();

    const searchInput = page.getByPlaceholder('Search devices by name, IP, MAC, hostname, or category...');
    await expect(searchInput).toBeVisible();

    // Search for "Gateway"
    await searchInput.fill('Gateway');
    await expect(page.getByText('Home Gateway & Router').first()).toBeVisible();

    // Search for non-existent device
    await searchInput.fill('XYZNonExistentDevice999');
    await expect(page.getByText(/No matching devices/i)).toBeVisible();

    // Clear search
    await searchInput.fill('');
    await expect(page.getByText('Home Gateway & Router').first()).toBeVisible();
  });

  test('5. Add Device button opens DeviceEditorModal and cancels cleanly', async ({ page }) => {
    await openTopologyTab(page);

    // Click "Add Device" button
    const addDeviceBtn = page.getByRole('button', { name: /Add Device/i }).first();
    await expect(addDeviceBtn).toBeVisible();
    await addDeviceBtn.click();

    // Modal should be open with device name input
    const modalHeading = page.getByRole('heading', { name: /Add Device/i });
    await expect(modalHeading).toBeVisible();

    // Close modal via Cancel button
    const cancelBtn = page.getByRole('button', { name: /Cancel/i });
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();

    await expect(modalHeading).not.toBeVisible();
  });

  test('6. WebRTC ICE Probe panel toggles and displays privacy disclosure', async ({ page }) => {
    await openTopologyTab(page);

    // Click ICE Probe button
    const iceBtn = page.getByRole('button', { name: /ICE Probe/i });
    await expect(iceBtn).toBeVisible();
    await iceBtn.click();

    // ICE Panel should be rendered with RFC 8828 privacy text
    await expect(page.getByText(/RFC 8828/i).first()).toBeVisible({ timeout: 5000 });

    // Toggle off
    await iceBtn.click();
    await expect(page.getByText(/RFC 8828/i).first()).not.toBeVisible();
  });

  test('7. Storage Settings dialog opens and shows local privacy preferences', async ({ page }) => {
    await openTopologyTab(page);

    // Click Storage button
    const storageBtn = page.getByRole('button', { name: /Storage:/i });
    await expect(storageBtn).toBeVisible();
    await storageBtn.click();

    // Dialog should show Local Storage & Privacy Preferences
    await expect(page.getByText(/Local Storage & Privacy Preferences/i)).toBeVisible();

    // Close dialog
    const closeBtn = page.getByRole('button', { name: /Cancel/i });
    await closeBtn.click();
    await expect(page.getByText(/Local Storage & Privacy Preferences/i)).not.toBeVisible();
  });
});
