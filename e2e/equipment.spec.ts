import { test, expect } from '@playwright/test';

test.describe('NetDetect Stage 3.3: Equipment Inspector & Catalog E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('1. navigates to Equipment section and displays verified catalog items', async ({ page }) => {
    // Click on Equipment link in navigation
    const navLink = page.getByRole('link', { name: /Equipment Inspector/i }).first();
    await expect(navLink).toBeVisible();
    await navLink.click();

    // Verify Equipment Section header
    const section = page.locator('#equipment');
    await expect(section).toBeVisible();
    await expect(section.getByRole('heading', { name: /Equipment Inspector & Verified Catalog/i })).toBeVisible();

    // Verify catalog device cards are rendered
    const cards = section.locator('div[class*="border-nd-border"]');
    await expect(cards.first()).toBeVisible();
  });

  test('2. searches and filters verified equipment by keyword and manufacturer', async ({ page }) => {
    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();

    // Search for "AX86U"
    const searchInput = section.getByLabel(/Search verified equipment catalog/i);
    await expect(searchInput).toBeVisible();
    await searchInput.fill('AX86U');

    // Verify ASUS RT-AX86U Pro is shown
    await expect(section.getByText(/RT-AX86U Pro/i)).toBeVisible();

    // Clear search
    await searchInput.fill('');

    // Filter by manufacturer "Ubiquiti"
    const mfgSelect = section.getByLabel(/Filter by manufacturer/i);
    await mfgSelect.selectOption('Ubiquiti');

    // Verify Ubiquiti model (UniFi Express or Dream Machine Pro) is present and non-Ubiquiti models are hidden
    await expect(section.getByText(/Dream Machine Pro/i)).toBeVisible();
    await expect(section.getByText(/RT-AX86U Pro/i)).not.toBeVisible();
  });

  test('3. opens SpecDrawer dialog, verifies technical details, and closes on Escape', async ({ page }) => {
    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();

    // Click "View Specs" on the first equipment card
    const viewSpecsBtn = section.getByRole('button', { name: /View full specifications/i }).first();
    await expect(viewSpecsBtn).toBeVisible();
    await viewSpecsBtn.click();

    // Verify Spec Drawer modal is visible
    const drawer = page.locator('div[role="dialog"]');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('heading', { name: /Throughput & Wireless Performance Standards/i })).toBeVisible();
    await expect(drawer.getByRole('heading', { name: /Hardware Architecture & Processing/i })).toBeVisible();

    // Close on Escape key
    await page.keyboard.press('Escape');
    await expect(drawer).not.toBeVisible();
  });

  test('4. selects devices, opens compare modal, and displays side-by-side comparison', async ({ page }) => {
    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();

    // Find comparison checkboxes in equipment cards
    const compareCheckboxes = section.getByLabel(/^Compare /i);
    await expect(compareCheckboxes.first()).toBeVisible();

    // Select first device
    await compareCheckboxes.nth(0).check();

    // Compare tray should be visible with "1 of 3 selected (select at least 2)"
    const tray = page.getByRole('region', { name: /Device comparison tray/i });
    await expect(tray).toBeVisible();
    await expect(tray.getByText(/1 of 3 selected/i)).toBeVisible();

    // Select second device
    await compareCheckboxes.nth(1).check();
    await expect(tray.getByText(/2 of 3 selected/i)).toBeVisible();

    // Click Compare button in tray
    const compareBtn = tray.getByRole('button', { name: /Compare 2 selected devices/i });
    await expect(compareBtn).toBeEnabled();
    await compareBtn.click();

    // Verify Comparison Modal
    const compareModal = page.getByRole('dialog', { name: /Hardware & Capability Comparison/i });
    await expect(compareModal).toBeVisible();
    await expect(compareModal.getByText(/Highlighted rows indicate genuine technical differences/i)).toBeVisible();

    // Close comparison modal
    await compareModal.getByRole('button', { name: /Close comparison modal/i }).click();
    await expect(compareModal).not.toBeVisible();
  });

  test('5. inspects sample router configuration in Web Worker and validates MAC privacy toggle', async ({ page }) => {
    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();

    // Switch to Private Config Inspector tab
    const inspectorTab = section.getByRole('button', { name: /Private Config Inspector/i });
    await inspectorTab.click();

    // Verify Privacy Guarantee Banner
    await expect(section.getByText(/100% Client-Side Privacy Isolation/i)).toBeVisible();

    // Click "Load sample: OpenWrt UCI"
    const loadUciBtn = section.getByRole('button', { name: /OpenWrt UCI/i });
    await expect(loadUciBtn).toBeVisible();
    await loadUciBtn.click();

    // Click "Inspect Configuration Safely"
    const inspectBtn = section.getByRole('button', { name: /Inspect Configuration Safely/i });
    await expect(inspectBtn).toBeEnabled();
    await inspectBtn.click();

    // Verify Results Summary
    await expect(section.getByText(/Safe Configuration Summary/i)).toBeVisible();

    // Verify SQM tab and details
    const sqmTab = section.getByRole('button', { name: /SQM Queue/i });
    await expect(sqmTab).toBeVisible();
    await sqmTab.click();
    await expect(section.getByText(/Smart Queue Management \(SQM\) Active/i)).toBeVisible();

    // Reset to inspect DHCP CSV
    const resetBtn = section.getByRole('button', { name: /Inspect Another Export/i });
    await resetBtn.click();

    // Wait for the initial form state to re-appear
    await expect(section.getByRole('button', { name: /OpenWrt UCI/i })).toBeVisible();

    // Load DHCP CSV sample
    const loadDhcpBtn = section.getByRole('button', { name: /DHCP.*CSV/i });
    await loadDhcpBtn.click();

    const inspectBtn2 = section.getByRole('button', { name: /Inspect Configuration Safely/i });
    await expect(inspectBtn2).toBeEnabled();
    await inspectBtn2.click();

    // Verify DHCP Leases tab is open
    const leasesTab = section.getByRole('button', { name: /^DHCP Leases \(/i });
    await expect(leasesTab).toBeVisible();

    // Verify Default Full Masking: XX:XX:XX:XX:XX:XX
    await expect(section.locator('code:has-text("XX:XX:XX:XX:XX:XX")').first()).toBeVisible();

    // Toggle "Show Vendor OUI Prefix"
    const ouiToggle = section.getByLabel(/Show Vendor OUI Prefix/i);
    await ouiToggle.check();

    // Verify OUI prefix is displayed (00:14:22:XX:XX:XX)
    await expect(section.locator('code:has-text("00:14:22:XX:XX:XX")')).toBeVisible();
  });

  test('6. switches language to Arabic and verifies Equipment RTL layout and technical LTR isolation', async ({ page }) => {
    // Click language button in navbar and select Arabic
    const langBtn = page.getByRole('button', { name: /Select interface language/i });
    await expect(langBtn).toBeVisible();
    await langBtn.click();

    const arOption = page.getByRole('menuitem', { name: /العربية/i });
    await expect(arOption).toBeVisible();
    await arOption.click();

    // Verify HTML dir="rtl" and lang="ar"
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    // Verify Equipment section header rendered in Arabic
    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole('heading', { name: /مفتش الأجهزة والكتالوج المعتمد/i })).toBeVisible();

    // Verify LTR isolation: <bdi> elements exist for technical specs inside Arabic context
    const bdiElements = section.locator('bdi');
    await expect(bdiElements.first()).toBeVisible();

    // Switch to Private Config Inspector tab in Arabic
    const inspectorTab = section.getByRole('button', { name: /مفتش الإعدادات الخاص/i });
    await inspectorTab.click();
    await expect(section.getByText(/عزل الخصوصية 100% على الجانب العميل/i)).toBeVisible();

    // Load OpenWrt UCI sample in Arabic
    const loadUciBtn = section.getByRole('button', { name: /OpenWrt UCI/i });
    await loadUciBtn.click();

    const inspectBtn = section.getByRole('button', { name: /فحص الإعدادات بأمان/i });
    await inspectBtn.click();

    // Verify Safe Summary in Arabic
    await expect(section.getByText(/ملخص آمن للإعدادات/i)).toBeVisible();
  });

  test('7. switches language to Urdu and verifies Equipment RTL layout and translation', async ({ page }) => {
    // Click language button in navbar and select Urdu
    const langBtn = page.getByRole('button', { name: /Select interface language/i });
    await expect(langBtn).toBeVisible();
    await langBtn.click();

    const urOption = page.getByRole('menuitem', { name: /اردو/i });
    await expect(urOption).toBeVisible();
    await urOption.click();

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');

    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole('heading', { name: /آلہ جانچ کار اور تصدیق شدہ فہرست/i })).toBeVisible();
  });

  test('8. switches language to Spanish and verifies Equipment translated catalog headers', async ({ page }) => {
    // Click language button in navbar and select Spanish
    const langBtn = page.getByRole('button', { name: /Select interface language/i });
    await expect(langBtn).toBeVisible();
    await langBtn.click();

    const esOption = page.getByRole('menuitem', { name: /Español/i });
    await expect(esOption).toBeVisible();
    await esOption.click();

    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');

    const section = page.locator('#equipment');
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole('heading', { name: /Inspector de Equipos y Catálogo Verificado/i })).toBeVisible();
  });
});
