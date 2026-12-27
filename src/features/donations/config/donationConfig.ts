import QRCode from 'qrcode';
import type {
  AddressFormatFamily,
  CryptoAssetConfig,
  CryptoNetworkOption,
  DonationConfig,
  ExternalDonationProviderConfig,
} from '../types';

export const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/itstaimoor';

const EVM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;
const BTC_LEGACY_OR_P2SH_REGEX = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const BTC_BECH32_REGEX = /^bc1[a-z0-9]{25,87}$/;
const XMR_ADDRESS_REGEX = /^[48][1-9A-HJ-NP-Za-km-z]{94}$/;

/**
 * Validates that an external donation URL uses HTTPS.
 * Returns an error string when invalid; never throws or silently rewrites the URL.
 */
export function validateHttpsDonationUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return `External donation URL must use HTTPS (received ${parsed.protocol}).`;
    }
    if (!parsed.hostname) {
      return 'External donation URL is missing a hostname.';
    }
    return undefined;
  } catch {
    return 'External donation URL is malformed.';
  }
}

/**
 * Basic format sanity check for a cryptocurrency receiving address.
 * Note: Format validation is only a syntactic sanity check and does NOT prove
 * wallet ownership, network compatibility, or on-chain activity.
 */
export function validateCryptoAddressFormat(
  address: string,
  family: AddressFormatFamily
): string | undefined {
  if (!address || address !== address.trim()) {
    return 'Receiving address must be a non-empty string without leading or trailing whitespace.';
  }

  switch (family) {
    case 'evm':
      if (!EVM_ADDRESS_REGEX.test(address)) {
        return 'Invalid EVM hexadecimal address format.';
      }
      return undefined;
    case 'btc':
      if (!BTC_LEGACY_OR_P2SH_REGEX.test(address) && !BTC_BECH32_REGEX.test(address)) {
        return 'Invalid Bitcoin Mainnet address format.';
      }
      return undefined;
    case 'xmr':
      if (!XMR_ADDRESS_REGEX.test(address)) {
        return 'Invalid Monero Mainnet address format.';
      }
      return undefined;
    default:
      return 'Unsupported address format family.';
  }
}

function createValidatedNetworkOption(
  option: Omit<CryptoNetworkOption, 'enabled' | 'validationError'>
): CryptoNetworkOption {
  const validationError = validateCryptoAddressFormat(option.address, option.formatFamily);
  return {
    ...option,
    enabled: !validationError,
    ...(validationError ? { validationError } : {}),
  };
}

function createExternalProvider(
  provider: Omit<ExternalDonationProviderConfig, 'enabled' | 'validationError'>
): ExternalDonationProviderConfig {
  const validationError = validateHttpsDonationUrl(provider.url);
  return {
    ...provider,
    enabled: !validationError,
    ...(validationError ? { validationError } : {}),
  };
}

const CRYPTO_ASSETS: readonly CryptoAssetConfig[] = [
  {
    symbol: 'USDT',
    name: 'Tether (USDT)',
    networks: [
      createValidatedNetworkOption({
        id: 'bsc-bep20',
        name: 'BNB Smart Chain (BEP20)',
        shortLabel: 'BEP20',
        standardLabel: 'BNB Smart Chain · BEP20',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
        formatFamily: 'evm',
      }),
    ],
  },
  {
    symbol: 'USDC',
    name: 'USD Coin (USDC)',
    networks: [
      createValidatedNetworkOption({
        id: 'bsc-bep20',
        name: 'BNB Smart Chain (BEP20)',
        shortLabel: 'BEP20',
        standardLabel: 'BNB Smart Chain · BEP20',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
        formatFamily: 'evm',
      }),
    ],
  },
  {
    symbol: 'ETH',
    name: 'Ethereum (ETH)',
    networks: [
      createValidatedNetworkOption({
        id: 'eth-erc20',
        name: 'Ethereum Mainnet (ERC20)',
        shortLabel: 'ERC20',
        standardLabel: 'Ethereum Mainnet · ERC20',
        address: '0x4ed1468fce86a8464c5120d1b3269a9e4ed40707',
        formatFamily: 'evm',
      }),
    ],
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin (BTC)',
    networks: [
      createValidatedNetworkOption({
        id: 'btc-mainnet',
        name: 'Bitcoin Mainnet (Native)',
        shortLabel: 'Native',
        standardLabel: 'Bitcoin Mainnet · Native',
        address: '15awqbKd6W3TKmkLZX2auyExcivP2vfVb9',
        formatFamily: 'btc',
      }),
    ],
  },
  {
    symbol: 'XMR',
    name: 'Monero (XMR)',
    networks: [
      createValidatedNetworkOption({
        id: 'xmr-mainnet',
        name: 'Monero Mainnet (Native)',
        shortLabel: 'Native',
        standardLabel: 'Monero Mainnet · Native',
        address:
          '8AxvcmSurRZ1rewev7u8sFZd5FbBYKhah434W6f3gXdJM45NsTTtYz4GSTMPqxARcuRo6mq1idjQCHcNcVHrwXphSBSiL29',
        formatFamily: 'xmr',
      }),
    ],
  },
] as const;

export const DONATION_CONFIG: DonationConfig = {
  externalProvider: createExternalProvider({
    id: 'buymeacoffee',
    name: 'Buy Me a Coffee',
    url: BUY_ME_A_COFFEE_URL,
    currency: 'USD',
  }),
  cryptoAssets: CRYPTO_ASSETS,
  supportedAssetCount: CRYPTO_ASSETS.filter((asset) =>
    asset.networks.some((network) => network.enabled)
  ).length,
};

export interface QrMatrixSvgData {
  viewBoxSize: number;
  path: string;
}

/**
 * Builds a deterministic SVG path and viewBox size locally from the exact receiving address
 * using QRCode.create(), enabling pure React JSX <svg> rendering with zero dangerouslySetInnerHTML.
 */
export function generateAddressQrMatrix(address: string): QrMatrixSvgData {
  if (!address || address !== address.trim()) {
    throw new Error('Cannot generate QR code for an empty or untrimmed address.');
  }

  const qr = QRCode.create(address, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const margin = 2;
  const viewBoxSize = moduleCount + margin * 2;
  const parts: string[] = [];

  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.modules.get(row, col)) {
        parts.push(`M${col + margin},${row + margin}h1v1h-1z`);
      }
    }
  }

  return { viewBoxSize, path: parts.join('') };
}

/**
 * Generates a crisp local SVG QR code string containing ONLY the exact receiving address.
 * Runs 100% locally in the browser; never sends addresses to any external QR service.
 */
export async function generateAddressQrSvg(address: string): Promise<string> {
  if (!address || address !== address.trim()) {
    throw new Error('Cannot generate QR code for an empty or untrimmed address.');
  }

  return QRCode.toString(address, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: {
      dark: '#1A1D20',
      light: '#FFFFFF',
    },
  });
}
