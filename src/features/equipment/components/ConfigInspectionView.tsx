import { useState, useRef, useEffect, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  ShieldCheck,
  Upload,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  HardDrive,
  Wifi,
  Layers,
  Users,
  Eye,
  EyeOff,
  HelpCircle,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { configParserService } from '../parsers/configParserService.ts';
import type {
  SanitizedConfigResult,
  SupportedConfigFormat,
  SanitizedNetworkInterface,
  SanitizedWirelessInterface,
  SanitizedDhcpLease,
  ParserWarning,
} from '../types/parser.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

const MAX_FILE_SIZE_BYTES = 256 * 1024; // 256 KB strict privacy cap

const SAMPLE_UCI = `# OpenWrt UCI Configuration Export
package network

config interface 'loopback'
\toption device 'lo'
\toption proto 'static'
\toption ipaddr '127.0.0.1'
\toption netmask '255.0.0.0'

config interface 'lan'
\toption device 'br-lan'
\toption proto 'static'
\toption ipaddr '192.168.1.1'
\toption netmask '255.255.255.0'
\toption dns '1.1.1.1 8.8.8.8'

config interface 'wan'
\toption device 'eth1'
\toption proto 'dhcp'
\toption mtu '1500'

package wireless

config wifi-device 'radio0'
\toption type 'mac80211'
\toption path 'platform/soc/soc:pcie'
\toption band '5g'
\toption htmode 'HE80'
\toption channel '36'

config wifi-iface 'default_radio0'
\toption device 'radio0'
\toption network 'lan'
\toption mode 'ap'
\toption ssid 'HomeFiber-5G'
\toption encryption 'sae-mixed'
\toption key 'RedactedSecretPassword99!'

package sqm

config queue 'eth1'
\toption interface 'eth1'
\toption enabled '1'
\toption qdisc 'cake'
\toption download '400000'
\toption upload '40000'
`;

const SAMPLE_DHCP_CSV = `timestamp,mac,ip,hostname,client_id
1731500000,00:14:22:01:23:45,192.168.1.101,LivingRoom-TV,*
1731500060,AA:BB:CC:DD:EE:FF,192.168.1.102,MacBook-Pro,01:aa:bb:cc:dd:ee:ff
1731500120,44:65:0D:88:99:AA,192.168.1.103,Pixel-Phone,*
1731500180,B8:27:EB:12:34:56,192.168.1.104,HomeAssistant-Pi,*
`;

const SAMPLE_DHCP_JSON = JSON.stringify(
  [
    {
      ip: '192.168.1.50',
      mac: 'E4:5F:01:2A:3B:4C',
      hostname: 'Work-ThinkPad',
      expiry: '2026-11-20T12:00:00Z',
    },
    {
      ip: '192.168.1.55',
      mac: '70:EE:50:11:22:33',
      hostname: 'Kitchen-Speaker',
      expiry: '2026-11-20T14:30:00Z',
    },
    {
      ip: '192.168.1.80',
      mac: '3C:5A:B4:99:88:77',
      hostname: 'Smart-Thermostat',
      expiry: '2026-11-20T18:00:00Z',
    },
  ],
  null,
  2,
);

export const ConfigInspectionView: FC = () => {
  const { t } = useI18n();
  const eq = t.equipment;

  const [inputText, setInputText] = useState('');
  const [selectedFormat, setSelectedFormat] = useState<SupportedConfigFormat>('auto-detect');
  const [isParsing, setIsParsing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inspectionResult, setInspectionResult] = useState<SanitizedConfigResult | null>(null);
  const [parseDurationMs, setParseDurationMs] = useState<number>(0);

  useEffect(() => {
    return () => {
      configParserService.cancel();
    };
  }, []);
  const [showOuiPrefix, setShowOuiPrefix] = useState(false);
  const [activeTab, setActiveTab] = useState<'interfaces' | 'wireless' | 'sqm' | 'leases' | 'warnings'>('interfaces');
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // File selection & size validation
  const handleFile = (file: File) => {
    setErrorMessage(null);

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage(
        eq.fileSizeExceededError.replace('{size}', (file.size / 1024).toFixed(1)),
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === 'string') {
        setInputText(text);
        runInspection(text, selectedFormat);
      }
    };
    reader.onerror = () => {
      setErrorMessage(eq.fileReadError);
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const runInspection = async (content: string, format: SupportedConfigFormat) => {
    if (!content.trim()) {
      setErrorMessage(eq.emptyInputError);
      return;
    }

    setIsParsing(true);
    setErrorMessage(null);

    const start = performance.now();
    try {
      const result = await configParserService.parse(content, { format });
      const duration = performance.now() - start;
      setParseDurationMs(duration);
      setInspectionResult(result);

      // Auto-select tab with data
      if (result.interfaces.length > 0) setActiveTab('interfaces');
      else if (result.wireless.length > 0) setActiveTab('wireless');
      else if (result.dhcpLeases.length > 0) setActiveTab('leases');
      else if (result.sqm) setActiveTab('sqm');
      else setActiveTab('warnings');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown parsing error occurred';
      setErrorMessage(`${eq.inspectionFailedPrefix} ${msg}`);
      setInspectionResult(null);
    } finally {
      setIsParsing(false);
    }
  };

  const resetInspection = () => {
    setInputText('');
    setInspectionResult(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Privacy Guarantee Header Banner */}
      <div className="p-4 rounded-xl bg-nd-teal/10 border border-nd-teal/20 text-xs text-nd-text flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-nd-teal shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-heading font-bold text-nd-teal block text-sm">
            {eq.privacyIsolationTitle}
          </span>
          <p className="text-nd-text-secondary leading-relaxed">
            {eq.privacyIsolationDesc}
          </p>
        </div>
      </div>

      {/* Input / Dropzone Area (Rendered when no results yet) */}
      {!inspectionResult && (
        <div className="space-y-4">
          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
              isDragOver
                ? 'border-nd-teal bg-nd-teal/5'
                : 'border-nd-border hover:border-nd-teal/40 bg-nd-surface'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept=".uci,.conf,.txt,.csv,.json"
              className="hidden"
              id="config-file-upload"
            />
            <div className="max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-full bg-nd-bg-secondary mx-auto flex items-center justify-center text-nd-teal border border-nd-border">
                <Upload className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="config-file-upload"
                  className="font-heading font-bold text-base text-nd-text cursor-pointer hover:text-nd-teal underline decoration-nd-teal/40"
                >
                  {eq.dropzoneSelectClick}
                </label>
                <p className="text-xs text-nd-text-secondary font-mono">
                  {eq.dropzoneOrDrag}
                </p>
              </div>
              <p className="text-[11px] text-nd-text-secondary">
                {eq.supportedFormatsDesc}
              </p>
            </div>
          </div>

          {/* Paste Text Alternative */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label htmlFor="config-paste" className="text-xs font-mono font-medium text-nd-text-secondary">
                {eq.pasteLabel}
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-nd-text-secondary">{eq.formatSelectorLabel}</span>
                <select
                  value={selectedFormat}
                  onChange={(e) => setSelectedFormat(e.target.value as SupportedConfigFormat)}
                  className="text-xs font-mono bg-nd-surface border border-nd-border rounded px-2 py-1 text-nd-text focus:outline-nd-teal"
                  aria-label={eq.formatSelectorAriaLabel}
                >
                  <option value="auto-detect">{eq.formatAuto}</option>
                  <option value="openwrt-uci">{eq.formatUci}</option>
                  <option value="dhcp-csv">{eq.formatDhcpCsv}</option>
                  <option value="dhcp-json">{eq.formatDhcpJson}</option>
                </select>
              </div>
            </div>

            <textarea
              id="config-paste"
              rows={6}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={eq.pastePlaceholder}
              className="w-full p-3 font-mono text-xs rounded-lg border border-nd-surface-dark bg-nd-surface-dark text-nd-text-light-dark placeholder:text-nd-text-muted-dark focus:border-nd-teal focus:ring-1 focus:ring-nd-teal focus:outline-none"
            />
          </div>

          {/* Quick Sample Loaders & Inspect Action */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono text-nd-text-secondary">{eq.loadSampleLabel}</span>
              <button
                type="button"
                onClick={() => {
                  setInputText(SAMPLE_UCI);
                  setSelectedFormat('openwrt-uci');
                }}
                className="text-[11px] font-mono px-2.5 py-1 rounded bg-nd-bg-secondary hover:bg-nd-border text-nd-text transition-colors cursor-pointer"
              >
                {eq.formatUci}
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputText(SAMPLE_DHCP_CSV);
                  setSelectedFormat('dhcp-csv');
                }}
                className="text-[11px] font-mono px-2.5 py-1 rounded bg-nd-bg-secondary hover:bg-nd-border text-nd-text transition-colors cursor-pointer"
              >
                {eq.formatDhcpCsv}
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputText(SAMPLE_DHCP_JSON);
                  setSelectedFormat('dhcp-json');
                }}
                className="text-[11px] font-mono px-2.5 py-1 rounded bg-nd-bg-secondary hover:bg-nd-border text-nd-text transition-colors cursor-pointer"
              >
                {eq.formatDhcpJson}
              </button>
            </div>

            <Button
              variant="forest"
              size="md"
              disabled={isParsing || !inputText.trim()}
              onClick={() => runInspection(inputText, selectedFormat)}
              className="w-full sm:w-auto text-xs font-semibold"
            >
              {isParsing ? eq.inspectingWorkerBtn : eq.inspectSafelyBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {errorMessage && (
        <div className="p-4 rounded-lg bg-nd-amber/15 border border-nd-amber/30 text-xs text-nd-amber-hover flex items-start gap-2.5 font-mono">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Results View */}
      {inspectionResult && (
        <div className="space-y-6">
          {/* Results Summary Header */}
          <div className="p-5 rounded-xl bg-nd-surface border border-nd-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="teal" size="sm" className="uppercase">
                  <bdi>{inspectionResult.format}</bdi>
                </Badge>
                <span className="text-xs font-mono text-nd-text-secondary">
                  <bdi>{eq.parsedInDuration.replace('{duration}', parseDurationMs.toFixed(1))}</bdi>
                </span>
                {inspectionResult.summary.redactedSecretsCount > 0 && (
                  <Badge variant="amber" size="sm">
                    {eq.secretsRedactedBadge.replace('{count}', String(inspectionResult.summary.redactedSecretsCount))}
                  </Badge>
                )}
              </div>
              <h3 className="font-heading font-bold text-lg text-nd-text">
                {eq.safeSummaryTitle}
              </h3>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={resetInspection}
              className="text-xs self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5 me-1.5" />
              <span>{eq.inspectAnotherBtn}</span>
            </Button>
          </div>

          {/* Results Sub-Tabs */}
          <div className="flex items-center gap-2 border-b border-nd-border overflow-x-auto">
            {inspectionResult.interfaces.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('interfaces')}
                className={`px-4 py-2 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'interfaces'
                    ? 'border-nd-teal text-nd-teal font-semibold'
                    : 'border-transparent text-nd-text-secondary hover:text-nd-text'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>{eq.tabInterfaces.replace('{count}', String(inspectionResult.interfaces.length))}</span>
              </button>
            )}

            {inspectionResult.wireless.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('wireless')}
                className={`px-4 py-2 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'wireless'
                    ? 'border-nd-teal text-nd-teal font-semibold'
                    : 'border-transparent text-nd-text-secondary hover:text-nd-text'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>{eq.tabWireless.replace('{count}', String(inspectionResult.wireless.length))}</span>
              </button>
            )}

            {inspectionResult.sqm && (
              <button
                type="button"
                onClick={() => setActiveTab('sqm')}
                className={`px-4 py-2 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'sqm'
                    ? 'border-nd-teal text-nd-teal font-semibold'
                    : 'border-transparent text-nd-text-secondary hover:text-nd-text'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{eq.tabSqm.replace('{qdisc}', (inspectionResult.sqm.qdisc || 'Cake').toUpperCase())}</span>
              </button>
            )}

            {inspectionResult.dhcpLeases.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('leases')}
                className={`px-4 py-2 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'leases'
                    ? 'border-nd-teal text-nd-teal font-semibold'
                    : 'border-transparent text-nd-text-secondary hover:text-nd-text'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{eq.tabDhcpLeases.replace('{count}', String(inspectionResult.dhcpLeases.length))}</span>
              </button>
            )}

            {inspectionResult.warnings.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('warnings')}
                className={`px-4 py-2 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'warnings'
                    ? 'border-nd-amber text-nd-amber font-semibold'
                    : 'border-transparent text-nd-text-secondary hover:text-nd-text'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{eq.tabWarnings.replace('{count}', String(inspectionResult.warnings.length))}</span>
              </button>
            )}
          </div>

          {/* Tab 1: Network Interfaces */}
          {activeTab === 'interfaces' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inspectionResult.interfaces.map((iface: SanitizedNetworkInterface, idx: number) => (
                  <div key={idx} className="p-4 rounded-lg bg-nd-surface border border-nd-border space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="font-heading font-bold text-sm text-nd-text"><bdi>{iface.name}</bdi></span>
                      <div className="flex items-center gap-1">
                        {iface.isWan && <Badge variant="teal" size="sm">WAN</Badge>}
                        {iface.isLan && <Badge variant="neutral" size="sm">LAN</Badge>}
                        <span className="text-nd-text-secondary uppercase"><bdi>[{iface.protocol || 'device'}]</bdi></span>
                      </div>
                    </div>
                    <div className="space-y-1 text-nd-text-secondary pt-1">
                      {iface.device && (
                        <div className="flex justify-between">
                          <span>{eq.physicalDeviceLabel}</span>
                          <span className="text-nd-text"><bdi>{iface.device}</bdi></span>
                        </div>
                      )}
                      {iface.ipAddress && (
                        <div className="flex justify-between">
                          <span>{eq.ipAddressLabel}</span>
                          <span className="text-nd-text font-semibold"><bdi>{iface.ipAddress}</bdi></span>
                        </div>
                      )}
                      {iface.netmask && (
                        <div className="flex justify-between">
                          <span>{eq.subnetMaskLabel}</span>
                          <span className="text-nd-text"><bdi>{iface.netmask}</bdi></span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Wireless Configurations */}
          {activeTab === 'wireless' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inspectionResult.wireless.map((wifi: SanitizedWirelessInterface, idx: number) => (
                  <div key={idx} className="p-4 rounded-lg bg-nd-surface border border-nd-border space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="font-heading font-bold text-sm text-nd-text">
                        {eq.radioDeviceTitle.replace('{device}', wifi.device)}
                      </span>
                      <Badge variant="teal" size="sm"><bdi>{wifi.band || 'Standard'}</bdi></Badge>
                    </div>
                    <div className="space-y-1.5 pt-1 text-nd-text-secondary">
                      <div className="flex items-center justify-between">
                        <span>{eq.ssidNameLabel}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-nd-text font-semibold"><bdi>{wifi.ssid || eq.hiddenSsid}</bdi></span>
                          <Badge variant="neutral" size="sm" className="text-[9px]">{eq.userProvidedTag}</Badge>
                        </div>
                      </div>
                      <div className="flex justify-between">
                        <span>{eq.encryptionLabel}</span>
                        <span className="text-nd-teal font-semibold"><bdi>{wifi.encryption || eq.openEncryption}</bdi></span>
                      </div>
                      {wifi.channelWidthMhz && (
                        <div className="flex justify-between">
                          <span>{eq.channelWidthLabel}</span>
                          <span className="text-nd-text"><bdi>{wifi.channelWidthMhz} MHz</bdi></span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: SQM / Bufferbloat Configuration */}
          {activeTab === 'sqm' && inspectionResult.sqm && (
            <div className="p-5 rounded-lg bg-nd-surface border border-nd-border space-y-4 text-xs font-mono">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-nd-teal" />
                  <span className="font-heading font-bold text-sm text-nd-text">
                    {eq.sqmActiveTitle}
                  </span>
                </div>
                <Badge variant="teal" size="sm" className="uppercase font-bold">
                  <bdi>{inspectionResult.sqm.qdisc || 'Cake'}</bdi>
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-3 rounded bg-nd-bg-secondary/40 border border-nd-border-subtle">
                  <span className="text-nd-text-secondary text-[10px] uppercase block">{eq.attachedInterfaceLabel}</span>
                  <span className="text-sm font-semibold text-nd-text"><bdi>{inspectionResult.sqm.interface || 'eth1'}</bdi></span>
                </div>
                <div className="p-3 rounded bg-nd-bg-secondary/40 border border-nd-border-subtle">
                  <span className="text-nd-text-secondary text-[10px] uppercase block">{eq.downloadLimitLabel}</span>
                  <span className="text-sm font-semibold text-nd-teal">
                    <bdi>
                      {inspectionResult.sqm.downloadSpeedKbps
                        ? `${(inspectionResult.sqm.downloadSpeedKbps / 1000).toFixed(1)} Mbps`
                        : eq.unlimited}
                    </bdi>
                  </span>
                </div>
                <div className="p-3 rounded bg-nd-bg-secondary/40 border border-nd-border-subtle">
                  <span className="text-nd-text-secondary text-[10px] uppercase block">{eq.uploadLimitLabel}</span>
                  <span className="text-sm font-semibold text-nd-teal">
                    <bdi>
                      {inspectionResult.sqm.uploadSpeedKbps
                        ? `${(inspectionResult.sqm.uploadSpeedKbps / 1000).toFixed(1)} Mbps`
                        : eq.unlimited}
                    </bdi>
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-nd-text-secondary leading-relaxed">
                {eq.bufferbloatProtectionNote.replace('{iface}', inspectionResult.sqm.interface || 'eth1')}
              </p>
            </div>
          )}

          {/* Tab 4: DHCP Leases with MAC Privacy Toggle */}
          {activeTab === 'leases' && (
            <div className="space-y-4">
              {/* Privacy Control Bar */}
              <div className="p-3.5 rounded-lg bg-nd-surface border border-nd-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center gap-2">
                  {showOuiPrefix ? (
                    <Eye className="w-4 h-4 text-nd-teal shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-nd-text-secondary shrink-0" />
                  )}
                  <div>
                    <span className="text-nd-text font-medium block">
                      {showOuiPrefix ? eq.macPrivacyOuiVisible : eq.macPrivacyActive}
                    </span>
                    <span className="text-[10px] text-nd-text-secondary">
                      {eq.macPrivacyGuarantee}
                    </span>
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showOuiPrefix}
                    onChange={(e) => setShowOuiPrefix(e.target.checked)}
                    className="w-4 h-4 rounded border-nd-border text-nd-teal focus:ring-nd-teal cursor-pointer"
                  />
                  <span className="text-nd-text font-medium">{eq.showOuiToggle}</span>
                </label>
              </div>

              {/* Leases Table */}
              <div className="rounded-lg border border-nd-border overflow-x-auto bg-nd-surface">
                <table className="w-full text-left rtl:text-right text-xs font-mono">
                  <thead>
                    <tr className="border-b border-nd-border bg-nd-bg-secondary/50 text-nd-text-secondary uppercase text-[10px]">
                      <th className="py-2.5 px-3">{eq.thIpAddress}</th>
                      <th className="py-2.5 px-3">{eq.thMaskedMac}</th>
                      <th className="py-2.5 px-3">{eq.thVendorOui}</th>
                      <th className="py-2.5 px-3">{eq.thClientHostname}</th>
                      <th className="py-2.5 px-3">{eq.thLeaseExpiry}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-nd-border-subtle">
                    {inspectionResult.dhcpLeases.map((lease: SanitizedDhcpLease, idx: number) => (
                      <tr key={idx} className="hover:bg-nd-bg-secondary/30">
                        <td className="py-2.5 px-3 font-semibold text-nd-text"><bdi>{lease.ip}</bdi></td>
                        <td className="py-2.5 px-3">
                          <code className="text-nd-teal">
                            <bdi>{showOuiPrefix ? lease.maskedMac : lease.fullMaskedMac || 'XX:XX:XX:XX:XX:XX'}</bdi>
                          </code>
                        </td>
                        <td className="py-2.5 px-3 text-nd-text-secondary">
                          {lease.macVendorOUI ? (
                            <span className="text-nd-text"><bdi>{lease.macVendorOUI}</bdi></span>
                          ) : (
                            <span className="text-nd-text-secondary/50">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {lease.hostname ? (
                            <div className="flex items-center gap-1.5" title={eq.unverifiedClientHostname}>
                              <span className="text-nd-text"><bdi>{lease.hostname}</bdi></span>
                              <HelpCircle className="w-3 h-3 text-nd-amber" />
                            </div>
                          ) : (
                            <span className="text-nd-text-secondary italic">{eq.unknownHostname}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-nd-text-secondary">
                          <bdi>{lease.leaseExpiry || eq.activeLease}</bdi>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 5: Warnings & Audit */}
          {activeTab === 'warnings' && (
            <div className="space-y-3">
              {inspectionResult.warnings.map((warn: ParserWarning, idx: number) => (
                <div key={idx} className="p-3.5 rounded-lg bg-nd-amber/10 border border-nd-amber/25 text-xs font-mono flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-nd-amber shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-bold text-nd-amber block"><bdi>{warn.code}</bdi></span>
                    <span className="text-nd-text">{warn.message}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
