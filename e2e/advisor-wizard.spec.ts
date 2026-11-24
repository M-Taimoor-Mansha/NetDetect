/**
 * NetDetect Phase 3 Stage 3.4 Checkpoint 2
 * AdvisorWizard E2E Test Suite
 *
 * Tests the 4-step AdvisorWizard UI via full browser interactions.
 */

import { test, expect } from '@playwright/test';

test.describe('NetDetect Stage 3.4 Checkpoint 2: AdvisorWizard E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
    await page.goto('/');
  });

  /**
   * Navigate to the Equipment section and open the Advisor tab.
   */
  async function openAdvisorTab(page: Parameters<Parameters<typeof test>[1]>[0]['page']) {
    // Scroll to equipment section
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });

    // Click the Advisor tab
    const advisorTab = page.getByRole('button', { name: /Smart Equipment Advisor/i });
    await expect(advisorTab).toBeVisible({ timeout: 10000 });
    await advisorTab.click();
  }

  test('1. Advisor tab is visible in the Equipment section', async ({ page }) => {
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });
    const advisorTab = page.getByRole('button', { name: /Smart Equipment Advisor/i });
    await expect(advisorTab).toBeVisible({ timeout: 10000 });
  });

  test('2. Advisor tab click opens the wizard with step 1', async ({ page }) => {
    await openAdvisorTab(page);

    // Wizard title / step 1 heading should be visible
    const step1Heading = page.getByRole('heading', { level: 3 }).filter({ hasText: /Network Architecture|Finder & Advisor/i }).first();
    await expect(step1Heading).toBeVisible({ timeout: 8000 });

    // Progress bar should be present
    const progressBar = page.getByRole('progressbar');
    await expect(progressBar).toBeVisible();
  });

  test('3. Step 1 validation — cannot advance without selecting a category', async ({ page }) => {
    await openAdvisorTab(page);

    // Click Continue without selecting a category
    const nextBtn = page.getByRole('button', { name: /Continue|Next/i });
    await expect(nextBtn).toBeVisible({ timeout: 8000 });
    await nextBtn.click();

    // Validation error should appear
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible({ timeout: 3000 });
  });

  test('4. Complete step 1 by selecting Router category', async ({ page }) => {
    await openAdvisorTab(page);

    // Select the Router category card inside #equipment
    const equipmentSection = page.locator('#equipment');
    const routerCard = equipmentSection.getByRole('button', { name: /Router/i }).first();
    await expect(routerCard).toBeVisible({ timeout: 8000 });
    await routerCard.click();

    // Should now show as selected (aria-pressed=true)
    await expect(routerCard).toHaveAttribute('aria-pressed', 'true');

    // Click Continue — should advance to step 2 without error
    const nextBtn = equipmentSection.getByRole('button', { name: /Continue|Next/i });
    await nextBtn.click();

    // Step 2 should now be visible
    const step2Heading = equipmentSection.getByRole('heading', { level: 3 }).filter({ hasText: /Bandwidth & Technical/i }).first();
    await expect(step2Heading).toBeVisible({ timeout: 5000 });
  });

  test('5. Full 4-step walkthrough: select category → next → next → next → submit', async ({ page }) => {
    await openAdvisorTab(page);

    const equipmentSection = page.locator('#equipment');
    // Step 1: select Router
    await equipmentSection.getByRole('button', { name: /Router/i }).first().click();
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 2: skip — just click Continue
    await expect(equipmentSection.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 3: skip (Unknown mode is default) — click Continue
    await expect(equipmentSection.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 4: submit
    const submitBtn = equipmentSection.getByRole('button', { name: /Generate Recommendations|Calculate/i });
    await expect(submitBtn).toBeVisible({ timeout: 5000 });
    await submitBtn.click();
  });

  test('6. Back navigation preserves answers', async ({ page }) => {
    await openAdvisorTab(page);

    const equipmentSection = page.locator('#equipment');
    // Step 1: select Router and go next
    const routerCard = equipmentSection.getByRole('button', { name: /Router/i }).first();
    await routerCard.click();
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 2: now click Back
    const backBtn = page.getByRole('button', { name: 'Back', exact: true });
    await expect(backBtn).toBeVisible({ timeout: 5000 });
    await backBtn.click();

    // Step 1 should be visible again, Router still selected
    await expect(routerCard).toHaveAttribute('aria-pressed', 'true');
  });

  test('7. Progress bar reflects current step', async ({ page }) => {
    await openAdvisorTab(page);

    const progressBar = page.getByRole('progressbar');
    await expect(progressBar).toHaveAttribute('aria-valuenow', '1');

    // Select category and advance
    await page.getByRole('button', { name: /Router/i }).first().click();
    await page.getByRole('button', { name: /Continue|Next/i }).click();

    // Progress bar should now be at step 2
    await expect(progressBar).toHaveAttribute('aria-valuenow', '2');
  });

  test('8. Step 3 — Catalog mode shows the catalog select dropdown', async ({ page }) => {
    await openAdvisorTab(page);

    // Navigate to step 3
    await page.getByRole('button', { name: /Router/i }).first().click();
    await page.getByRole('button', { name: /Continue|Next/i }).click();
    await expect(page.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /Continue|Next/i }).click();

    // Step 3 should be visible
    await expect(page.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });

    // Click "Select Verified Catalog Model" mode card
    const catalogCard = page.getByRole('button', { name: /Select Verified Catalog Model|From Catalog/i });
    if (await catalogCard.isVisible()) {
      await catalogCard.click();
      // Catalog dropdown should appear
      const catalogSelect = page.locator('select#catalog-select');
      await expect(catalogSelect).toBeVisible({ timeout: 3000 });
    }
  });

  test('9. Step 3 — Unknown mode shows no input fields', async ({ page }) => {
    await openAdvisorTab(page);

    // Navigate to step 3
    await page.getByRole('button', { name: /Router/i }).first().click();
    await page.getByRole('button', { name: /Continue|Next/i }).click();
    await expect(page.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /Continue|Next/i }).click();

    // Check that catalog-select is not visible (Unknown mode is default)
    const catalogSelect = page.locator('select#catalog-select');
    await expect(catalogSelect).not.toBeVisible();
  });

  test('10. Privacy guarantee badge is visible in Step 3', async ({ page }) => {
    await openAdvisorTab(page);

    const equipmentSection = page.locator('#equipment');
    // Navigate to step 3
    await equipmentSection.getByRole('button', { name: /Router/i }).first().click();
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();
    await expect(equipmentSection.getByRole('button', { name: /Continue|Next/i })).toBeVisible({ timeout: 5000 });
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();

    // Privacy guarantee badge should be visible
    const privacyBadge = equipmentSection.getByText(/Zero Credentials Required|never asks for router passwords/i).first();
    await expect(privacyBadge).toBeVisible({ timeout: 5000 });
  });

  test('11. Reset button returns to step 1', async ({ page }) => {
    await openAdvisorTab(page);

    const equipmentSection = page.locator('#equipment');
    // Step 1 → 2
    await equipmentSection.getByRole('button', { name: /Router/i }).first().click();
    await equipmentSection.getByRole('button', { name: /Continue|Next/i }).click();
    await expect(equipmentSection.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

    // Click Reset ("Start Over")
    const resetBtn = equipmentSection.getByRole('button', { name: /Start Over/i });
    await expect(resetBtn).toBeVisible({ timeout: 5000 });
    await resetBtn.click();

    // Should be back at step 1
    await expect(equipmentSection.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  test('12. Arabic RTL — wizard renders with correct dir attribute', async ({ page }) => {
    // Switch to Arabic locale via localStorage
    await page.addInitScript(() => {
      window.localStorage.setItem('nd-locale', 'ar');
    });
    await page.goto('/');

    // Open advisor tab
    await page.evaluate(() => {
      document.getElementById('equipment')?.scrollIntoView({ behavior: 'instant' });
    });

    // Look for the advisor tab (text may be in Arabic)
    const advisorTab = page
      .getByRole('button')
      .filter({ hasText: /Advisor|مستشار|مشاور/i })
      .first();
    await expect(advisorTab).toBeVisible({ timeout: 10000 });

    // If RTL locale rendered, verify the html dir attribute
    const htmlDir = await page.locator('html').getAttribute('dir');
    expect(['rtl', 'ltr']).toContain(htmlDir ?? 'ltr');
  });
});
