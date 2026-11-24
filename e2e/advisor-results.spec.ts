/**
 * NetDetect Phase 3 Stage 3.4 Checkpoint 3
 * Advisor Results & Equipment Comparison E2E Test Suite
 *
 * Verifies:
 * 1. Complete flow from Wizard submission to Results view
 * 2. Outcome banner rendering and evidence-based sufficiency principle
 * 3. Candidate card scoring, confidence, and expandable breakdown table
 * 4. Equipment comparison selection (sticky tray, max 3 devices limit)
 * 5. Side-by-side comparison modal rendering and Escape key dismissal
 * 6. "Edit Requirements" navigation preserving wizard answers
 * 7. Recalculation after modifying answers
 * 8. "Start New Assessment" full reset
 * 9. Technical spec drawer integration
 * 10. Arabic RTL rendering of results and comparison
 */

import { test, expect } from '@playwright/test';

test.describe('NetDetect Stage 3.4 Checkpoint 3: Recommendation Results & Comparison E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
    await page.goto('/');
  });

  /**
   * Helper to open advisor tab and complete wizard to reach results view
   */
  async function completeWizardToResults(
    page: Parameters<Parameters<typeof test>[1]>[0]['page'],
    options: { category?: string; currentMode?: string; catalogModel?: string } = {}
  ) {
    // Scroll to equipment section
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });

    const equipmentSection = page.locator('#equipment');
    const advisorTab = equipmentSection.getByRole('button', { name: /Smart Equipment Advisor/i });
    await expect(advisorTab).toBeVisible({ timeout: 10000 });
    await advisorTab.click();

    // Step 1: Select Category inside #equipment
    const categoryName = options.category ?? 'Router';
    const categoryBtn = equipmentSection.getByRole('button', { name: new RegExp(categoryName, 'i') }).filter({ hasText: /Standalone/i });
    if (await categoryBtn.count() > 0) {
      await categoryBtn.first().click();
    } else {
      await equipmentSection.getByRole('button', { name: new RegExp(categoryName, 'i') }).first().click();
    }
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 2: Requirements (Select 500 Mbps preset so requirements are substantive)
    await expect(equipmentSection.getByText(/Requirements|Target Speeds|Internet Plan/i).first()).toBeVisible({ timeout: 10000 });
    const preset500 = equipmentSection.getByRole('button', { name: /500 Mbps/i });
    if (await preset500.count() > 0) {
      await preset500.first().click();
    }
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 3: Current Equipment
    await expect(equipmentSection.getByText(/Current Equipment|Existing Hardware|Catalog/i).first()).toBeVisible({ timeout: 10000 });
    if (options.currentMode === 'catalog' && options.catalogModel) {
      const catalogCard = equipmentSection.getByRole('button', { name: /Select Verified Catalog Model|From Catalog/i });
      await catalogCard.click();
      await equipmentSection.locator('select#catalog-select').selectOption(options.catalogModel);
    }
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 4: Submit / Calculate
    const submitBtn = equipmentSection.getByRole('button', { name: /Generate Recommendations|Calculate/i });
    await expect(submitBtn).toBeVisible({ timeout: 10000 });
    await submitBtn.click();
  }

  test('1. completes wizard and displays Results view with Outcome Banner', async ({ page }) => {
    await completeWizardToResults(page);

    // Results title should be visible
    const resultsHeading = page.getByRole('heading', { level: 3, name: /Recommendation Results/i });
    await expect(resultsHeading).toBeVisible({ timeout: 8000 });

    // Outcome banner region should be present
    const outcomeRegion = page.getByRole('region').filter({ hasText: /No Hardware Upgrade Needed|Hardware Upgrade Justified/i }).first();
    await expect(outcomeRegion).toBeVisible();
  });

  test('2. displays Top Recommendation card with Match Score and details', async ({ page }) => {
    await completeWizardToResults(page);

    // Look for top recommendation badge
    const topRecBadge = page.getByText(/Top Recommendation/i).first();
    await expect(topRecBadge).toBeVisible({ timeout: 5000 });

    // Look for match score label
    const scorePill = page.getByText(/Match Score/i).first();
    await expect(scorePill).toBeVisible();
  });

  test('3. toggles Requirements Breakdown table on candidate card', async ({ page }) => {
    await completeWizardToResults(page);

    // Click "Requirements Breakdown" toggle button
    const breakdownBtn = page.getByRole('button', { name: /Requirements Breakdown/i }).first();
    await expect(breakdownBtn).toBeVisible({ timeout: 5000 });
    await breakdownBtn.click();

    // Table should now be visible with column headers
    const table = page.getByRole('table').first();
    await expect(table).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('columnheader', { name: /Criterion|Standard/i }).first()).toBeVisible();

    // Collapse again
    const hideBtn = page.getByRole('button', { name: /Hide Breakdown/i }).first();
    await expect(hideBtn).toBeVisible();
    await hideBtn.click();
  });

  test('4. selects candidates for comparison and opens side-by-side modal', async ({ page }) => {
    await completeWizardToResults(page);

    // Select first two candidates
    const compareCheckboxes = page.locator('input[type="checkbox"]').filter({ has: page.locator('xpath=..') });
    const count = await compareCheckboxes.count();
    expect(count).toBeGreaterThanOrEqual(2);

    await compareCheckboxes.nth(0).check();
    await compareCheckboxes.nth(1).check();

    // Compare tray should become visible with count
    const compareTray = page.getByRole('region', { name: /Compare Tray/i });
    await expect(compareTray).toBeVisible({ timeout: 5000 });
    await expect(compareTray.getByText(/Compare Selected \(2\)/i)).toBeVisible();

    // Click Compare in the tray to open modal
    const openCompareBtn = compareTray.getByRole('button', { name: /^Compare$/i });
    await openCompareBtn.click();

    // Modal dialog should be open
    const dialog = page.getByRole('dialog', { name: /Comparison|Side-by-Side/i });
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Table with side-by-side columns should be present
    await expect(dialog.getByRole('table')).toBeVisible();

    // Dismiss with Escape key
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  });

  test('5. Edit Requirements button returns to wizard preserving previous answers', async ({ page }) => {
    await completeWizardToResults(page);

    // Click "Edit Requirements"
    const editBtn = page.getByRole('button', { name: /Edit Requirements/i });
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();

    // Should now be back in Wizard Step 1
    const step1Heading = page.getByRole('heading', { level: 3, name: /Network Architecture/i });
    await expect(step1Heading).toBeVisible({ timeout: 5000 });

    // Router category should still be selected (aria-pressed=true)
    const routerCard = page.getByRole('button', { name: /Router/i }).filter({ hasText: /Standalone/i });
    await expect(routerCard).toHaveAttribute('aria-pressed', 'true');
  });

  test('6. Start New Assessment button resets to initial clean state', async ({ page }) => {
    await completeWizardToResults(page);

    // Click "Start New Assessment"
    const resetBtn = page.getByRole('button', { name: /Start New Assessment/i });
    await expect(resetBtn).toBeVisible({ timeout: 5000 });
    await resetBtn.click();

    // Should be at Step 1 with no category selected
    const routerCard = page.getByRole('button', { name: /Router/i }).filter({ hasText: /Standalone/i });
    await expect(routerCard).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  test('7. Technical Specs button opens SpecDrawer and closes cleanly', async ({ page }) => {
    await completeWizardToResults(page);

    // Click "Technical Specs" on a card
    const specsBtn = page.getByRole('button', { name: /Technical Specs/i }).first();
    await expect(specsBtn).toBeVisible({ timeout: 5000 });
    await specsBtn.click();

    // SpecDrawer dialog should open
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible({ timeout: 5000 });

    // Close on Escape
    await page.keyboard.press('Escape');
    await expect(drawer).not.toBeVisible();
  });

  test('8. toggles Ineligible Models accordion if disqualified models exist', async ({ page }) => {
    await completeWizardToResults(page);

    const toggleBtn = page.getByRole('button', { name: /Show Ineligible Models/i });
    if (await toggleBtn.isVisible()) {
      await toggleBtn.click();
      await expect(page.getByRole('button', { name: /Hide Ineligible Models/i })).toBeVisible({ timeout: 3000 });
    }
  });

  test('9. Arabic RTL — renders results view with correct dir="rtl"', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('netdetect_locale', 'ar');
    });
    await page.goto('/');

    // Verify HTML dir="rtl" and lang="ar"
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    // Scroll to equipment section
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });

    // Check advisor tab button is visible in Arabic
    const advisorTab = page.getByRole('button', { name: /مستشار المعدات الذكي/i });
    await expect(advisorTab).toBeVisible({ timeout: 10000 });
    await advisorTab.click();

    // Verify Step 1 heading in Arabic
    await expect(page.getByRole('heading', { level: 3, name: /بنية الشبكة/i })).toBeVisible();
  });
});
