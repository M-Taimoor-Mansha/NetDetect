import type { FC } from 'react';
import {
  Router,
  Network,
  Wifi,
  Globe,
  Cpu,
  Shield,
  Layers,
  Server,
  Monitor,
  Laptop,
  Box,
  Boxes,
  AppWindow,
  Database,
  Activity,
  Lock,
  HardDrive,
  FolderOpen,
  Smartphone,
  Tablet,
  Printer,
  Tv,
  Home,
  Wrench,
  Cloud,
} from 'lucide-react';
import type { NetworkDeviceCategory } from '../../topology/types/inventory.ts';

export const HomeLabCategoryIcon: FC<{
  category: NetworkDeviceCategory;
  className?: string;
}> = ({ category, className = 'w-4 h-4' }) => {
  switch (category) {
    case 'gateway':
    case 'modem':
      return <Globe className={className} aria-hidden="true" />;
    case 'router':
      return <Router className={className} aria-hidden="true" />;
    case 'firewall':
      return <Shield className={className} aria-hidden="true" />;
    case 'switch':
    case 'subnet':
      return <Network className={className} aria-hidden="true" />;
    case 'access-point':
      return <Wifi className={className} aria-hidden="true" />;
    case 'vlan':
      return <Layers className={className} aria-hidden="true" />;
    case 'server':
    case 'hypervisor':
    case 'k8s-node':
      return <Server className={className} aria-hidden="true" />;
    case 'vm':
    case 'mini-pc':
    case 'raspberry-pi':
      return <Cpu className={className} aria-hidden="true" />;
    case 'computer':
    case 'workstation':
      return <Monitor className={className} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={className} aria-hidden="true" />;
    case 'docker-host':
    case 'docker-container':
      return <Box className={className} aria-hidden="true" />;
    case 'container-stack':
      return <Boxes className={className} aria-hidden="true" />;
    case 'reverse-proxy':
    case 'web-server':
      return <Cloud className={className} aria-hidden="true" />;
    case 'database':
      return <Database className={className} aria-hidden="true" />;
    case 'monitoring':
      return <Activity className={className} aria-hidden="true" />;
    case 'dns-service':
      return <Globe className={className} aria-hidden="true" />;
    case 'auth-service':
      return <Lock className={className} aria-hidden="true" />;
    case 'app':
      return <AppWindow className={className} aria-hidden="true" />;
    case 'nas':
    case 'san':
    case 'storage-pool':
    case 'backup-system':
      return <HardDrive className={className} aria-hidden="true" />;
    case 'network-share':
      return <FolderOpen className={className} aria-hidden="true" />;
    case 'mobile':
      return <Smartphone className={className} aria-hidden="true" />;
    case 'tablet':
      return <Tablet className={className} aria-hidden="true" />;
    case 'printer':
      return <Printer className={className} aria-hidden="true" />;
    case 'smart-tv':
      return <Tv className={className} aria-hidden="true" />;
    case 'smart-home-hub':
    case 'iot-smart-home':
      return <Home className={className} aria-hidden="true" />;
    case 'custom':
    case 'other':
    default:
      return <Wrench className={className} aria-hidden="true" />;
  }
};
