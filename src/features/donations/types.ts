export type CryptoAssetSymbol = 'USDT' | 'USDC' | 'ETH' | 'BTC' | 'XMR';

export type CryptoNetworkId = 'bsc-bep20' | 'eth-erc20' | 'btc-mainnet' | 'xmr-mainnet';

export type AddressFormatFamily = 'evm' | 'btc' | 'xmr';

export interface ExternalDonationProviderConfig {
  id: 'buymeacoffee';
  name: string;
  url: string;
  currency: 'USD';
  enabled: boolean;
  validationError?: string;
}

export interface CryptoNetworkOption {
  id: CryptoNetworkId;
  name: string;
  shortLabel: string;
  standardLabel: string;
  address: string;
  formatFamily: AddressFormatFamily;
  enabled: boolean;
  validationError?: string;
}

export interface CryptoAssetConfig {
  symbol: CryptoAssetSymbol;
  name: string;
  networks: readonly CryptoNetworkOption[];
}

export interface DonationConfig {
  externalProvider: ExternalDonationProviderConfig;
  cryptoAssets: readonly CryptoAssetConfig[];
  supportedAssetCount: number;
}
