/**
 * NetDetect Router Configuration Parser Automated Tests
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Validates OpenWrt UCI parsing, DHCP CSV parsing, DHCP JSON parsing,
 * credential redaction, MAC masking, input limits, and privacy guarantees.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseOpenWrtUci } from '../parsers/uciParser.ts';
import { parseDhcpCsv } from '../parsers/dhcpCsvParser.ts';
import { parseDhcpJson } from '../parsers/dhcpJsonParser.ts';
import { parseRouterConfig } from '../parsers/unifiedParser.ts';
import { ConfigParserService } from '../parsers/configParserService.ts';
import { maskMacAddress, isValidIpv4, isValidIpv6, validateIpAddress, sanitizeHostname, isSensitiveKey } from '../parsers/sanitizers.ts';

describe('NetDetect Stage 3.3 Checkpoint 2: Secure Router Configuration Parsers', () => {
  describe('1. Sanitizers and Security Primitives', () => {
    it('masks valid MAC addresses and preserves only the first 3 octets (OUI prefix)', () => {
      const res1 = maskMacAddress('AA:BB:CC:DD:EE:FF');
      assert.strictEqual(res1.valid, true);
      assert.strictEqual(res1.oui, 'AA:BB:CC');
      assert.strictEqual(res1.maskedMac, 'AA:BB:CC:XX:XX:XX');

      const res2 = maskMacAddress('00-14-22-01-23-45');
      assert.strictEqual(res2.valid, true);
      assert.strictEqual(res2.oui, '00:14:22');
      assert.strictEqual(res2.maskedMac, '00:14:22:XX:XX:XX');

      const res3 = maskMacAddress('c0ff.ee12.3456');
      assert.strictEqual(res3.valid, true);
      assert.strictEqual(res3.oui, 'C0:FF:EE');
      assert.strictEqual(res3.maskedMac, 'C0:FF:EE:XX:XX:XX');
    });

    it('rejects malformed MAC addresses without guessing or repairing', () => {
      const res = maskMacAddress('invalid-mac-address');
      assert.strictEqual(res.valid, false);
      assert.strictEqual(res.oui, null);
      assert.strictEqual(res.maskedMac, 'XX:XX:XX:XX:XX:XX');
    });

    it('validates IPv4 addresses strictly, rejecting octal and out-of-range octets', () => {
      assert.strictEqual(isValidIpv4('192.168.1.1'), true);
      assert.strictEqual(isValidIpv4('10.0.0.254'), true);
      assert.strictEqual(isValidIpv4('256.1.1.1'), false);
      assert.strictEqual(isValidIpv4('192.168.01.1'), false); // Leading zero prohibited
      assert.strictEqual(isValidIpv4('not-an-ip'), false);
    });

    it('validates IPv6 addresses', () => {
      assert.strictEqual(isValidIpv6('2001:db8::1'), true);
      assert.strictEqual(isValidIpv6('fe80::1ff:fe23:4567:890a'), true);
      assert.strictEqual(isValidIpv6('invalid:ipv6::zzz'), false);
    });

    it('normalizes IP addresses via validateIpAddress, rejecting invalid strings', () => {
      assert.strictEqual(validateIpAddress(' 192.168.1.1 '), '192.168.1.1');
      assert.strictEqual(validateIpAddress(' 2001:db8::1 '), '2001:db8::1');
      assert.strictEqual(validateIpAddress('999.999.999.999'), null);
      assert.strictEqual(validateIpAddress(null), null);
    });

    it('sanitizes hostnames, stripping non-printable characters and truncating length', () => {
      const clean = sanitizeHostname('John’s-MacBook-Pro\x00\x08\x1B');
      assert.ok(clean);
      assert.ok(!clean.includes('\x00'));
      assert.ok(!clean.includes('\x1B'));

      // Empty after sanitization returns null
      assert.strictEqual(sanitizeHostname('   \x00\x07   '), null);
    });

    it('identifies sensitive credential keys accurately', () => {
      assert.strictEqual(isSensitiveKey('key'), true);
      assert.strictEqual(isSensitiveKey('password'), true);
      assert.strictEqual(isSensitiveKey('wpa_psk'), true);
      assert.strictEqual(isSensitiveKey('private_key'), true);
      assert.strictEqual(isSensitiveKey('auth_secret'), true);
      assert.strictEqual(isSensitiveKey('pppoe_password'), true);
      assert.strictEqual(isSensitiveKey('ipaddr'), false);
      assert.strictEqual(isSensitiveKey('netmask'), false);
      assert.strictEqual(isSensitiveKey('ssid'), false);
    });
  });

  describe('2. OpenWrt UCI Configuration Parser', () => {
    const validUci = `
# OpenWrt Network Configuration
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

config interface 'wan'
\toption device 'eth1'
\toption proto 'dhcp'
\toption username 'user@isp.com'
\toption password 'SuperSecretIspPassword99!'

package wireless

config wifi-device 'radio0'
\toption type 'mac80211'
\toption channel '36'
\toption band '5g'
\toption htmode 'HE80'

config wifi-iface 'default_radio0'
\toption device 'radio0'
\toption network 'lan'
\toption mode 'ap'
\toption ssid 'SafeHomeNetwork'
\toption encryption 'sae-mixed'
\toption key 'SuperSecretWpaPassword123!'

package sqm

config queue 'eth1'
\toption interface 'eth1'
\toption enabled '1'
\toption qdisc 'cake'
\toption download '500000'
\toption upload '40000'
`;

    it('extracts interfaces, wireless configuration, and SQM parameters safely', () => {
      const result = parseOpenWrtUci(validUci);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.format, 'openwrt-uci');

      // Interfaces
      assert.strictEqual(result.interfaces.length, 3);
      const lan = result.interfaces.find((i) => i.name === 'lan');
      assert.ok(lan);
      assert.strictEqual(lan.ipAddress, '192.168.1.1');
      assert.strictEqual(lan.isLan, true);

      const wan = result.interfaces.find((i) => i.name === 'wan');
      assert.ok(wan);
      assert.strictEqual(wan.protocol, 'dhcp');
      assert.strictEqual(wan.isWan, true);

      // Wireless
      assert.strictEqual(result.wireless.length, 1);
      const wifi = result.wireless[0];
      assert.strictEqual(wifi.band, '5GHz');
      assert.strictEqual(wifi.channelWidthMhz, 80);
      assert.strictEqual(wifi.ssid, 'SafeHomeNetwork');
      assert.strictEqual(wifi.encryption, 'sae-mixed');

      // SQM
      assert.ok(result.sqm);
      assert.strictEqual(result.sqm.enabled, true);
      assert.strictEqual(result.sqm.qdisc, 'cake');
      assert.strictEqual(result.sqm.downloadSpeedKbps, 500000);
      assert.strictEqual(result.sqm.uploadSpeedKbps, 40000);
    });

    it('strictly redacts passwords and keys from the output', () => {
      const result = parseOpenWrtUci(validUci);
      const jsonString = JSON.stringify(result);

      assert.ok(!jsonString.includes('SuperSecretWpaPassword123!'), 'Wi-Fi password was not redacted!');
      assert.ok(!jsonString.includes('SuperSecretIspPassword99!'), 'PPPoE password was not redacted!');

      assert.ok(result.summary.redactedSecretsCount >= 2);
      assert.ok(result.warnings.some((w) => w.code === 'CREDENTIALS_REDACTED'));
    });

    it('treats shell command injection strings purely as inert text', () => {
      const maliciousUci = `
config interface 'wan'
\toption device 'eth1'
\toption proto 'dhcp'
\toption hostname '$(reboot)'
\toption description '\`rm -rf /\`'
\toption custom '; cat /etc/passwd ;'
`;
      const result = parseOpenWrtUci(maliciousUci);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.interfaces.length, 1);
    });
  });

  describe('3. Generic DHCP Leases CSV Parser', () => {
    const validCsv = `ip_address,mac_address,hostname,expires
192.168.1.50,AA:BB:CC:11:22:33,Alice-Laptop,2026-03-15 12:00:00
192.168.1.51,00:11:22:33:44:55,"Bob's iPhone, Blue",2026-03-15 13:00:00
192.168.1.52,FF:EE:DD:66:77:88,Smart-TV,2026-03-15 14:00:00
`;

    it('parses CSV leases, handling quoted fields with commas and masking all MACs', () => {
      const result = parseDhcpCsv(validCsv);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.format, 'dhcp-csv');
      assert.strictEqual(result.dhcpLeases.length, 3);

      const lease1 = result.dhcpLeases[0];
      assert.strictEqual(lease1.ip, '192.168.1.50');
      assert.strictEqual(lease1.maskedMac, 'AA:BB:CC:XX:XX:XX');
      assert.strictEqual(lease1.macVendorOUI, 'AA:BB:CC');
      assert.strictEqual(lease1.hostname, 'Alice-Laptop');
      assert.strictEqual(lease1.hostnameIsUncertain, true);

      // Quoted with comma inside
      const lease2 = result.dhcpLeases[1];
      assert.strictEqual(lease2.ip, '192.168.1.51');
      assert.strictEqual(lease2.maskedMac, '00:11:22:XX:XX:XX');
      assert.strictEqual(lease2.hostname, "Bob's iPhone, Blue");
    });

    it('rejects empty or single-row CSV files safely', () => {
      const resEmpty = parseDhcpCsv('   ');
      assert.strictEqual(resEmpty.success, false);
      assert.ok(resEmpty.warnings.some((w) => w.code === 'MALFORMED_RECORD'));

      const resHeaderOnly = parseDhcpCsv('ip,mac,hostname');
      assert.strictEqual(resHeaderOnly.success, false);
      assert.ok(resHeaderOnly.warnings.some((w) => w.code === 'MALFORMED_RECORD'));
    });

    it('enforces maximum lease record ceiling on large CSV files', () => {
      let largeCsv = 'ip,mac,hostname\n';
      for (let i = 1; i <= 300; i++) {
        largeCsv += `192.168.1.${i % 250},AA:BB:CC:00:00:${(i % 99).toString().padStart(2, '0')},device-${i}\n`;
      }

      const result = parseDhcpCsv(largeCsv);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.dhcpLeases.length, 250); // Capped at 250
      assert.ok(result.warnings.some((w) => w.code === 'RECORD_LIMIT_REACHED'));
    });
  });

  describe('4. Generic DHCP Leases JSON Parser', () => {
    it('parses JSON top-level array of leases with alternative field keys', () => {
      const jsonArray = JSON.stringify([
        { ipAddress: '192.168.1.100', macAddress: '11:22:33:44:55:66', deviceName: 'Pixel-8' },
        { client_ip: '192.168.1.101', hardware_address: '77:88:99:AA:BB:CC', name: 'Smart-Speaker' },
      ]);

      const result = parseDhcpJson(jsonArray);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.dhcpLeases.length, 2);
      assert.strictEqual(result.dhcpLeases[0].maskedMac, '11:22:33:XX:XX:XX');
      assert.strictEqual(result.dhcpLeases[0].hostname, 'Pixel-8');
      assert.strictEqual(result.dhcpLeases[1].maskedMac, '77:88:99:XX:XX:XX');
    });

    it('parses JSON object containing a leases array', () => {
      const jsonObj = JSON.stringify({
        generatedAt: '2026-03-15T12:00:00Z',
        leases: [
          { ip: '10.0.0.15', mac: 'AA:11:BB:22:CC:33', hostname: 'Work-Laptop', expires: '3600' },
        ],
      });

      const result = parseDhcpJson(jsonObj);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.dhcpLeases.length, 1);
      assert.strictEqual(result.dhcpLeases[0].ip, '10.0.0.15');
      assert.strictEqual(result.dhcpLeases[0].maskedMac, 'AA:11:BB:XX:XX:XX');
    });

    it('handles malformed JSON syntax safely without throwing unhandled exceptions', () => {
      const result = parseDhcpJson('{ "leases": [ { "ip": "192.168.1.1", TRUNCATED... ');
      assert.strictEqual(result.success, false);
      assert.ok(result.warnings.some((w) => w.code === 'MALFORMED_RECORD'));
    });
  });

  describe('5. Unified Parser & Autodetection', () => {
    it('autodetects JSON format correctly', () => {
      const result = parseRouterConfig('[ { "ip": "192.168.1.20", "mac": "aa:bb:cc:dd:ee:ff" } ]');
      assert.strictEqual(result.format, 'dhcp-json');
      assert.strictEqual(result.success, true);
    });

    it('autodetects OpenWrt UCI format correctly', () => {
      const result = parseRouterConfig("config interface 'lan'\n\toption proto 'static'\n");
      assert.strictEqual(result.format, 'openwrt-uci');
      assert.strictEqual(result.success, true);
    });

    it('autodetects CSV format correctly', () => {
      const result = parseRouterConfig('ip,mac,hostname\n192.168.1.10,AA:BB:CC:11:22:33,PC\n');
      assert.strictEqual(result.format, 'dhcp-csv');
      assert.strictEqual(result.success, true);
    });

    it('enforces the 256 KB file size boundary strictly', () => {
      const oversizedContent = 'a'.repeat(256 * 1024 + 10);
      const result = parseRouterConfig(oversizedContent);
      assert.strictEqual(result.success, false);
      assert.ok(result.warnings.some((w) => w.code === 'FILE_SIZE_LIMIT_EXCEEDED'));
    });
  });

  describe('6. ConfigParserService & Worker Lifecycle Integration', () => {
    it('parses content through service with size validation and fallback', async () => {
      const service = new ConfigParserService();
      const csv = 'ip,mac,hostname\n192.168.1.80,00:11:22:33:44:55,Tablet\n';
      const result = await service.parse(csv, { format: 'dhcp-csv' });

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.dhcpLeases.length, 1);
      assert.strictEqual(result.dhcpLeases[0].maskedMac, '00:11:22:XX:XX:XX');
    });

    it('rejects oversized inputs before parser execution', async () => {
      const service = new ConfigParserService();
      const oversized = 'x'.repeat(270 * 1024);
      const result = await service.parse(oversized);

      assert.strictEqual(result.success, false);
      assert.ok(result.warnings.some((w) => w.code === 'FILE_SIZE_LIMIT_EXCEEDED'));
    });

    it('cancels gracefully without throwing uncaught errors', () => {
      const service = new ConfigParserService();
      assert.doesNotThrow(() => {
        service.cancel();
      });
    });
  });

  describe('7. Privacy & Security Regression Tests', () => {
    it('guarantees full unmasked MAC addresses never appear in output', () => {
      const rawMac = 'AA:BB:CC:DD:EE:FF';
      const csv = `ip,mac,hostname\n192.168.1.10,${rawMac},Device\n`;
      const result = parseRouterConfig(csv);

      const json = JSON.stringify(result);
      assert.ok(!json.includes(rawMac), 'Full MAC address leaked into output!');
      assert.ok(json.includes('AA:BB:CC:XX:XX:XX'), 'Masked MAC was not present!');
    });

    it('guarantees Wi-Fi keys and VPN secrets never appear in output', () => {
      const secretPsk = 'SuperSecretWifiPassword999';
      const secretWireguard = 'aW52YWxpZF93aXJlZ3VhcmRfcHJpdmF0ZV9rZXk=';
      const uci = `
config wifi-iface 'wifi'
\toption ssid 'MyHome'
\toption key '${secretPsk}'

config wireguard_peer 'peer1'
\toption public_key 'public_key_abc'
\toption preshared_key '${secretWireguard}'
`;
      const result = parseRouterConfig(uci);
      const json = JSON.stringify(result);

      assert.ok(!json.includes(secretPsk), 'Wi-Fi PSK leaked into output!');
      assert.ok(!json.includes(secretWireguard), 'WireGuard key leaked into output!');
    });

    it('marks all hostnames with hostnameIsUncertain: true to prevent identity overclaiming', () => {
      const csv = 'ip,mac,hostname\n192.168.1.10,AA:BB:CC:11:22:33,Asus-RT-AX86U-Router\n';
      const result = parseRouterConfig(csv);

      assert.strictEqual(result.dhcpLeases[0].hostnameIsUncertain, true);
      assert.strictEqual(result.dhcpLeases[0].hostname, 'Asus-RT-AX86U-Router');
    });
  });
});
