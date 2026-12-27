import { test, expect } from '@playwright/test';

test.describe('NetDetect Light, Dark & System Theme Integration', () => {
  test('defaults to system preference and switches between Light, Dark, and System cleanly', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Switch explicitly to Light Mode
    await page.getByTestId('theme-switcher-btn').click();
    await page.getByTestId('theme-option-light').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Reload and verify persisted Light Mode overrides dark system preference
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Switch explicitly to Dark Mode
    await page.getByTestId('theme-switcher-btn').click();
    await page.getByTestId('theme-option-dark').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Switch back to System and verify OS media change is tracked
    await page.getByTestId('theme-switcher-btn').click();
    await page.getByTestId('theme-option-system').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('preserves HomeLab Map Studio and Donation state across theme switches with zero overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?view=homelab');

    const studio = page.getByTestId('homelab-map-studio');
    await studio.scrollIntoViewIfNeeded();
    await page.getByTestId('homelab-templates-btn').click();
    await page.getByTestId('homelab-tpl-docker-homelab').click();
    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Ubuntu Docker Host');

    // Select BTC in Donations
    await page.getByTestId('support-section').scrollIntoViewIfNeeded();
    await page.getByTestId('crypto-asset-BTC').click();
    await expect(page.getByTestId('crypto-receiving-address')).toHaveText(
      '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9'
    );

    // Toggle Dark Mode and verify neither HomeLab nor Donation state is lost
    await page.getByTestId('theme-switcher-btn').click();
    await page.getByTestId('theme-option-dark').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByTestId('crypto-receiving-address')).toHaveText(
      '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9'
    );
    await expect(page.getByTestId('homelab-svg-canvas')).toContainText('Ubuntu Docker Host');

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(desktopOverflow).toBe(false);
  });

  test('supports Arabic and Urdu RTL with Dark Mode on mobile viewports without overflow', async ({
    page,
  }) => {
    for (const lang of ['ar', 'ur']) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

      await page.getByTestId('theme-switcher-btn').click();
      await page.getByTestId('theme-option-dark').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    }
  });
});
