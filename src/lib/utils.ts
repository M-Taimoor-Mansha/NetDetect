export function cn(...inputs: (string | undefined | null | false)[]): string {
  return inputs.filter(Boolean).join(' ');
}

export function formatSignal(dbm: number | null): { label: string; colorClass: string; quality: string } {
  if (dbm === null) {
    return { label: 'Wired', colorClass: 'text-nd-teal', quality: 'Full 1.0 Gbps' };
  }
  if (dbm >= -50) {
    return { label: `${dbm} dBm`, colorClass: 'text-nd-online', quality: 'Excellent' };
  }
  if (dbm >= -65) {
    return { label: `${dbm} dBm`, colorClass: 'text-nd-online', quality: 'Good' };
  }
  if (dbm >= -75) {
    return { label: `${dbm} dBm`, colorClass: 'text-nd-warn', quality: 'Fair' };
  }
  return { label: `${dbm} dBm`, colorClass: 'text-nd-offline', quality: 'Weak' };
}

