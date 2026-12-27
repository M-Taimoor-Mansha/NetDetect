import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUY_ME_A_COFFEE_URL,
  DONATION_CONFIG,
  generateAddressQrMatrix,
  generateAddressQrSvg,
  validateCryptoAddressFormat,
  validateHttpsDonationUrl,
} from '../config/donationConfig.ts';

describe('Donation Configuration & Safeguards', () => {
  it('preserves the exact Buy Me a Coffee URL and validates HTTPS', () => {
    assert.equal(BUY_ME_A_COFFEE_URL, 'https://buymeacoffee.com/itstaimoor');
    assert.equal(DONATION_CONFIG.externalProvider.url, 'https://buymeacoffee.com/itstaimoor');
    assert.equal(DONATION_CONFIG.externalProvider.enabled, true);
    assert.equal(DONATION_CONFIG.externalProvider.currency, 'USD');

    assert.equal(validateHttpsDonationUrl('https://buymeacoffee.com/itstaimoor'), undefined);
    assert.ok(validateHttpsDonationUrl('http://buymeacoffee.com/itstaimoor'));
    assert.ok(validateHttpsDonationUrl('not-a-url'));
  });

  it('preserves all five supplied cryptocurrency asset/network/address entries verbatim', () => {
    assert.equal(DONATION_CONFIG.cryptoAssets.length, 5);
    assert.equal(DONATION_CONFIG.supportedAssetCount, 5);

    const expected = [
      {
        symbol: 'USDT',
        networkId: 'bsc-bep20',
        networkName: 'BNB Smart Chain (BEP20)',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
      },
      {
        symbol: 'USDC',
        networkId: 'bsc-bep20',
        networkName: 'BNB Smart Chain (BEP20)',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
      },
      {
        symbol: 'ETH',
        networkId: 'eth-erc20',
        networkName: 'Ethereum Mainnet (ERC20)',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
      },
      {
        symbol: 'BTC',
        networkId: 'btc-mainnet',
        networkName: 'Bitcoin Mainnet (Native)',
        address: '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9',
      },
      {
        symbol: 'XMR',
        networkId: 'xmr-mainnet',
        networkName: 'Monero Mainnet (Native)',
        address:
          '8AxvcmSurRZ1rewev7u8sFZd5FbBYKhah434W6f3gXdJM45NsTTtYz4GSTMPqxARcuRo6mq1idjQCHcNcVHrwXphSBSiL29',
      },
    ];

    for (const item of expected) {
      const asset = DONATION_CONFIG.cryptoAssets.find((a) => a.symbol === item.symbol);
      assert.ok(asset, `Missing asset ${item.symbol}`);
      assert.equal(asset.networks.length, 1);
      const net = asset.networks[0];
      assert.equal(net.id, item.networkId);
      assert.equal(net.name, item.networkName);
      assert.equal(net.address, item.address);
      assert.equal(net.enabled, true);
    }
  });

  it('rejects malformed addresses without silent repair', () => {
    assert.ok(validateCryptoAddressFormat('0x123', 'evm'));
    assert.ok(validateCryptoAddressFormat(' 0x4ed1468fce86a8464c5120d1b3269a9e4ed40707 ', 'evm'));
    assert.ok(validateCryptoAddressFormat('invalid-btc-address', 'btc'));
    assert.ok(validateCryptoAddressFormat('4short', 'xmr'));
  });

  it('generates local SVG QR codes and safe React SVG matrix paths for exact receiving addresses', async () => {
    const btcAddress = '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9';
    const svg = await generateAddressQrSvg(btcAddress);
    assert.ok(svg.includes('<svg'));
    assert.ok(svg.includes('</svg>'));

    const matrix = generateAddressQrMatrix(btcAddress);
    assert.ok(matrix.viewBoxSize > 20);
    assert.ok(matrix.path.startsWith('M'));
    assert.throws(() => generateAddressQrMatrix(''));
    assert.throws(() => generateAddressQrMatrix(` ${btcAddress}`));

    await assert.rejects(() => generateAddressQrSvg(''));
    await assert.rejects(() => generateAddressQrSvg(` ${btcAddress}`));
  });
});
