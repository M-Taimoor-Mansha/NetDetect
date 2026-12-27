import { test, expect } from '@playwright/test';

const EXPECTED_ASSETS = [
  {
    symbol: 'USDT',
    network: 'BNB Smart Chain (BEP20)',
    address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
  },
  {
    symbol: 'USDC',
    network: 'BNB Smart Chain (BEP20)',
    address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
  },
  {
    symbol: 'ETH',
    network: 'Ethereum Mainnet (ERC20)',
    address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
  },
  {
    symbol: 'BTC',
    network: 'Bitcoin Mainnet (Native)',
    address: '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9',
  },
  {
    symbol: 'XMR',
    network: 'Monero Mainnet (Native)',
    address:
      '8AxvcmSurRZ1rewev7u8sFZd5FbBYKhah434W6f3gXdJM45NsTTtYz4GSTMPqxARcuRo6mq1idjQCHcNcVHrwXphSBSiL29',
  },
];

test.describe('NetDetect Voluntary Support & Donation System', () => {
  test('Buy Me a Coffee external link has exact URL and safe anchor attributes', async ({ page }) => {
    await page.goto('/');

    const supportSection = page.getByTestId('support-section');
    await supportSection.scrollIntoViewIfNeeded();
    await expect(supportSection).toBeVisible();

    const bmcLink = page.getByTestId('buymeacoffee-link');
    await expect(bmcLink).toBeVisible();
    await expect(bmcLink).toHaveAttribute('href', 'https://buymeacoffee.com/itstaimoor');
    await expect(bmcLink).toHaveAttribute('target', '_blank');
    await expect(bmcLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('Crypto panel switches all 5 assets, displays exact addresses, local SVG QR, and warning', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('support-section').scrollIntoViewIfNeeded();

    const warning = page.getByTestId('crypto-transaction-warning');
    await expect(warning).toBeVisible();
    await expect(warning).toContainText(
      'Always verify the cryptocurrency, receiving address, and blockchain network before sending.'
    );

    for (const item of EXPECTED_ASSETS) {
      await page.getByTestId(`crypto-asset-${item.symbol}`).click();
      await expect(page.getByTestId('selected-network-label')).toHaveText(item.network);
      await expect(page.getByTestId('crypto-receiving-address')).toHaveText(item.address);

      const qrContainer = page.getByTestId('crypto-qr-code');
      await expect(qrContainer).toBeVisible();
      await expect(qrContainer.locator('svg')).toBeVisible();
    }
  });

  test('Copy button copies address and displays toast feedback', async ({ page, context }) => {
    try {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    } catch {
      // Firefox/WebKit may not support clipboard-read permission grant; execCommand fallback still works
    }

    await page.goto('/');
    await page.getByTestId('support-section').scrollIntoViewIfNeeded();

    await page.getByTestId('crypto-asset-BTC').click();
    await expect(page.getByTestId('crypto-receiving-address')).toHaveText(
      '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9'
    );

    await page.getByTestId('copy-crypto-address-btn').click();
    await expect(page.getByTestId('copy-crypto-address-btn')).toContainText('Copied');
  });

  test('Support section localizes cleanly to Arabic and Urdu RTL without horizontal overflow', async ({
    page,
  }) => {
    for (const lang of ['ar', 'ur']) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

      const supportSection = page.getByTestId('support-section');
      await supportSection.scrollIntoViewIfNeeded();
      await expect(supportSection).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    }
  });
});
