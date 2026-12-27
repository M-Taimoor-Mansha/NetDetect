import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, QrCode, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '../../../hooks/useI18n';
import { Card } from '../../../components/ui/Card';
import { DONATION_CONFIG, generateAddressQrMatrix } from '../config/donationConfig';
import type { CryptoAssetConfig, CryptoNetworkOption } from '../types';

function formatTemplate(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, value),
    template
  );
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);

  try {
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export const CryptoDonationPanel: React.FC = () => {
  const { t } = useI18n();
  const assets = DONATION_CONFIG.cryptoAssets;

  const [selectedSymbol, setSelectedSymbol] = useState<CryptoAssetConfig['symbol']>(
    assets[0]?.symbol ?? 'USDT'
  );

  const selectedAsset = assets.find((a) => a.symbol === selectedSymbol) ?? assets[0];

  const [selectedNetworkId, setSelectedNetworkId] = useState<CryptoNetworkOption['id']>(
    selectedAsset?.networks[0]?.id ?? 'bsc-bep20'
  );

  const selectedNetwork =
    selectedAsset?.networks.find((n) => n.id === selectedNetworkId) ??
    selectedAsset?.networks[0];

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSelectAsset = (asset: CryptoAssetConfig) => {
    setSelectedSymbol(asset.symbol);
    const firstEnabled = asset.networks.find((n) => n.enabled) ?? asset.networks[0];
    if (firstEnabled) {
      setSelectedNetworkId(firstEnabled.id);
    }
    setCopiedKey(null);
  };

  const selectedAddress = selectedNetwork?.enabled ? selectedNetwork.address : null;

  const qrMatrix = selectedAddress
    ? (() => {
        try {
          return generateAddressQrMatrix(selectedAddress);
        } catch {
          return null;
        }
      })()
    : null;

  useEffect(() => {
    if (!copiedKey) return;
    const timer = window.setTimeout(() => setCopiedKey(null), 2500);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  const activeCopyKey =
    selectedAsset && selectedNetwork
      ? `${selectedAsset.symbol}:${selectedNetwork.id}`
      : null;
  const isCopied = Boolean(activeCopyKey && copiedKey === activeCopyKey);

  const handleCopyAddress = async () => {
    if (!selectedAsset || !selectedNetwork || !selectedNetwork.enabled) return;

    const ok = await copyTextToClipboard(selectedNetwork.address);
    if (ok) {
      setCopiedKey(`${selectedAsset.symbol}:${selectedNetwork.id}`);
      toast.success(
        formatTemplate(t.donations.copySuccessToast, {
          asset: selectedAsset.symbol,
          network: selectedNetwork.name,
        })
      );
    } else {
      toast.error(t.donations.copyErrorToast);
    }
  };

  return (
    <Card variant="surface" className="p-6 md:p-7 space-y-6" data-testid="crypto-donation-panel">
      <div className="space-y-1.5">
        <h3 className="font-heading text-lg font-bold text-nd-text-primary">
          {t.donations.cryptoHeading}
        </h3>
        <p className="text-sm text-nd-text-secondary leading-relaxed">
          {t.donations.cryptoSubtitle}
        </p>
      </div>

      {/* Step 1: Asset Selector */}
      <div className="space-y-2.5">
        <span className="block text-xs font-semibold uppercase tracking-wider text-nd-text-muted">
          {t.donations.selectAssetLabel}
        </span>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t.donations.selectAssetLabel}
        >
          {assets.map((asset) => {
            const isSelected = asset.symbol === selectedAsset?.symbol;
            return (
              <button
                key={asset.symbol}
                type="button"
                onClick={() => handleSelectAsset(asset)}
                aria-pressed={isSelected}
                data-testid={`crypto-asset-${asset.symbol}`}
                className={`px-3.5 py-2 rounded-md text-sm font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass ${
                  isSelected
                    ? 'bg-nd-forest text-nd-text-inverse border-nd-forest shadow-xs'
                    : 'bg-nd-bg-secondary text-nd-text border-nd-border hover:border-nd-brass/60 hover:bg-nd-surface'
                }`}
              >
                <bdi dir="ltr">{asset.symbol}</bdi>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Network Selector */}
      {selectedAsset && (
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold uppercase tracking-wider text-nd-text-muted">
            {t.donations.selectNetworkLabel}
          </span>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t.donations.selectNetworkLabel}
          >
            {selectedAsset.networks.map((network) => {
              const isSelected = network.id === selectedNetwork?.id;
              return (
                <button
                  key={network.id}
                  type="button"
                  disabled={!network.enabled}
                  onClick={() => {
                    setSelectedNetworkId(network.id);
                    setCopiedKey(null);
                  }}
                  aria-pressed={isSelected}
                  data-testid={`crypto-network-${network.id}`}
                  className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass ${
                    isSelected
                      ? 'bg-nd-brass/15 text-nd-text-primary border-nd-brass font-semibold'
                      : 'bg-nd-surface text-nd-text-secondary border-nd-border hover:border-nd-brass/50'
                  }`}
                >
                  <bdi dir="ltr">{network.name}</bdi>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Address + Local QR Code */}
      {selectedAsset && selectedNetwork && selectedNetwork.enabled ? (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-start p-4 rounded-lg bg-nd-bg-secondary/70 border border-nd-border">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-nd-forest text-nd-text-inverse">
                <bdi dir="ltr">{selectedAsset.symbol}</bdi>
              </span>
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-nd-brass/15 text-nd-text-primary border border-nd-brass/40"
                data-testid="selected-network-label"
              >
                <bdi dir="ltr">{selectedNetwork.name}</bdi>
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="crypto-receiving-address"
                className="block text-xs font-semibold uppercase tracking-wider text-nd-text-muted"
              >
                {t.donations.addressLabel}
              </label>
              <div
                id="crypto-receiving-address"
                data-testid="crypto-receiving-address"
                className="p-3 rounded-md bg-nd-surface border border-nd-border font-mono text-xs sm:text-sm text-nd-text-primary break-all select-all leading-relaxed"
              >
                <bdi dir="ltr">{selectedNetwork.address}</bdi>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyAddress}
                data-testid="copy-crypto-address-btn"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold bg-nd-forest text-nd-text-inverse hover:bg-nd-forest-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass"
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{t.donations.copiedBtn}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>{t.donations.copyAddressBtn}</span>
                  </>
                )}
              </button>
              <p className="text-xs text-nd-text-secondary leading-snug">
                {formatTemplate(t.donations.addressNotice, {
                  network: selectedNetwork.name,
                })}
              </p>
            </div>
          </div>

          {/* Local SVG QR Code (Pure React JSX, zero dangerouslySetInnerHTML) */}
          <div className="flex flex-col items-center gap-2 mx-auto md:mx-0">
            <div className="p-2.5 bg-white rounded-lg border border-nd-border shadow-xs">
              {qrMatrix ? (
                <div
                  data-testid="crypto-qr-code"
                  className="w-32 h-32"
                >
                  <svg
                    role="img"
                    aria-label={formatTemplate(t.donations.qrAlt, {
                      asset: selectedAsset.symbol,
                      network: selectedNetwork.name,
                    })}
                    viewBox={`0 0 ${qrMatrix.viewBoxSize} ${qrMatrix.viewBoxSize}`}
                    shapeRendering="crispEdges"
                    className="w-full h-full block"
                  >
                    <rect
                      width={qrMatrix.viewBoxSize}
                      height={qrMatrix.viewBoxSize}
                      fill="#FFFFFF"
                    />
                    <path d={qrMatrix.path} fill="#1A1D20" />
                  </svg>
                </div>
              ) : (
                <div
                  data-testid="crypto-qr-fallback"
                  className="w-32 h-32 flex flex-col items-center justify-center text-center p-2 text-xs text-nd-text-muted gap-1.5"
                >
                  <QrCode className="w-6 h-6 text-nd-text-muted" aria-hidden="true" />
                  <span>{t.donations.qrUnavailable}</span>
                </div>
              )}
            </div>
            <span className="text-[11px] text-nd-text-muted text-center max-w-[160px] leading-tight">
              {t.donations.qrLocalNote}
            </span>
          </div>
        </div>
      ) : (
        <div
          role="alert"
          className="p-4 rounded-lg bg-nd-bg-secondary border border-nd-border flex items-center gap-2.5 text-sm text-nd-text-secondary"
        >
          <ShieldAlert className="w-4 h-4 text-nd-brass shrink-0" aria-hidden="true" />
          <span>{t.donations.assetUnavailable}</span>
        </div>
      )}

      {/* Mandatory Irreversible Transaction Warning */}
      <div
        role="note"
        data-testid="crypto-transaction-warning"
        className="p-4 rounded-lg bg-nd-amber-subtle border border-nd-amber/35 flex items-start gap-3"
      >
        <AlertTriangle className="w-5 h-5 text-nd-amber shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-nd-text">
            {t.donations.warningTitle}
          </p>
          <p className="text-xs sm:text-sm text-nd-text-secondary leading-relaxed">
            {t.donations.warningBody}
          </p>
        </div>
      </div>
    </Card>
  );
};
