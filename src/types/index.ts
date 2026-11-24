export type DeviceCategory =
  | 'computer'
  | 'mobile'
  | 'iot'
  | 'network'
  | 'media'
  | 'gaming';

export type ConnectionType = 'wifi6' | 'wifi5' | 'wifi24' | 'ethernet';

export interface DeviceTelemetry {
  id: string;
  name: string;
  category: DeviceCategory;
  ip: string;
  macMasked: string;
  connection: ConnectionType;
  band: '2.4 GHz' | '5 GHz' | '6 GHz' | 'Gigabit Ethernet';
  signalDbm: number | null;
  linkRateMbps: number;
  status: 'online' | 'idle' | 'offline';
  vendor: string;
  node: string;
  channel: string | number;
  rxTxRate: {
    rx: string;
    tx: string;
  };
  securityProtocol: string;
  isSimulatedNotice?: string;
}

export interface NetworkHealthSnapshot {
  interfaceName: string;
  detectedProtocol: string;
  pingMs: number;
  jitterMs: number;
  dnsResolver: string;
  securitySandbox: string;
}

