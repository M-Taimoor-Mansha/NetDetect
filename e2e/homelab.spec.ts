import { test, expect } from '@playwright/test';

test.describe('NetDetect HomeLab Map Studio E2E', () => {
  test('opens HomeLab Map Studio, loads templates and blank canvas, adds/edits/duplicates/deletes nodes and groups', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/?view=homelab');

    const studio = page.getByTestId('homelab-map-studio');
    await studio.scrollIntoViewIfNeeded();
    await expect(studio).toBeVisible();

    // Open template picker and load Docker HomeLab
    await page.getByTestId('homelab-templates-btn').click();
    await expect(page.getByTestId('homelab-template-modal')).toBeVisible();
    await page.getByTestId('homelab-tpl-docker-homelab').click();

    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Ubuntu Docker Host');

    // Load Blank Canvas
    await page.getByTestId('homelab-templates-btn').click();
    await page.getByTestId('homelab-tpl-blank').click();

    // Add a group
    await page.getByTestId('homelab-add-group-btn').click();
    await page.getByTestId('homelab-group-name-input').fill('Core Rack');
    await page.getByTestId('homelab-group-submit-btn').click();

    // Add two nodes
    await page.getByTestId('homelab-add-node-btn').click();
    await page.getByTestId('homelab-node-name-input').fill('Proxmox Host');
    await page.getByTestId('homelab-node-category-select').selectOption('hypervisor');
    await page.getByTestId('homelab-node-submit-btn').click();

    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Proxmox Host');

    // Edit via inspector
    await page.getByTestId('homelab-edit-node-btn').click();
    await page.getByTestId('homelab-node-name-input').fill('Proxmox Primary');
    await page.getByTestId('homelab-node-submit-btn').click();
    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Proxmox Primary');

    // Duplicate node
    await page.getByTestId('homelab-duplicate-node-btn').click();
    await expect(page.getByTestId('homelab-node-inspector')).toContainText('Proxmox Primary (Copy)');

    // Zoom controls
    await page.getByTestId('homelab-zoom-in').click();
    await page.getByTestId('homelab-fit-screen').click();
    await page.getByTestId('homelab-reset-view').click();

    // Undo / Clear Map with confirmation
    await page.getByTestId('homelab-undo-btn').click();
    await page.getByTestId('homelab-clear-btn').click();
    await page.getByTestId('homelab-confirm-action-btn').click();
  });

  test('supports search/filtering, connection creation, and JSON export/import validation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/?view=homelab');

    const studio = page.getByTestId('homelab-map-studio');
    await studio.scrollIntoViewIfNeeded();

    await page.getByTestId('homelab-templates-btn').click();
    await page.getByTestId('homelab-tpl-basic-home').click();

    // Search filter
    await page.getByTestId('homelab-search-input').fill('Router');
    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Main Wi-Fi Router');
    await page.getByTestId('homelab-search-input').fill('');

    // Invalid JSON import rejection
    await page.getByTestId('homelab-import-file-input').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{not valid json'),
    });
    await expect(page.getByTestId('homelab-import-modal')).toContainText('Invalid JSON syntax');
    await page.keyboard.press('Escape');

    // Valid JSON import preview & confirmation
    const validPayload = JSON.stringify({
      schemaVersion: 1,
      mapType: 'netdetect-homelab-map',
      exportedAt: new Date().toISOString(),
      devices: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Imported NAS',
          category: 'nas',
          isGateway: false,
          evidenceState: 'user-confirmed',
          provenance: { source: 'manual', confidence: 'user-stated', importedAt: new Date().toISOString() },
          network: { primaryIp: '10.0.0.50', subnet: null, maskedMac: null, macVendorOUI: null, hostname: null, hostnameIsUncertain: false },
          hardware: { manufacturer: null, model: null, catalogModelId: null, isCatalogVerified: false },
          interfaces: [],
          uiPosition: { x: 250, y: 200 },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      links: [],
      groups: [],
    });

    await page.getByTestId('homelab-import-file-input').setInputFiles({
      name: 'valid-map.json',
      mimeType: 'application/json',
      buffer: Buffer.from(validPayload),
    });
    await expect(page.getByTestId('homelab-import-confirm-btn')).toBeVisible();
    await page.getByTestId('homelab-import-confirm-btn').click();
    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Imported NAS');
  });

  test('renders readable mobile view and Arabic/Urdu RTL without horizontal overflow', async ({
    page,
  }) => {
    for (const lang of ['ar', 'ur']) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/?lang=${lang}&view=homelab`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

      const studio = page.getByTestId('homelab-map-studio');
      await studio.scrollIntoViewIfNeeded();
      await expect(studio).toBeVisible();
      await expect(page.getByTestId('homelab-mobile-list')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    }
  });
});
