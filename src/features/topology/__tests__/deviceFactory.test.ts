/**
 * NetDetect Device Factory Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. Deterministic device creation with UUID generation
 * 2. Mandatory property validation and category checks
 * 3. Sanitization of hostnames, IP addresses, and MAC addresses
 * 4. Rejection of prohibited sensitive credentials
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createInventoryDevice,
  validateInventoryDevice,
  generateStableUuid,
} from '../models/deviceFactory.ts';

describe('Stage 3.5 CP2: Device Factory & UUID Generation', () => {
  it('generates unique RFC 4122 v4 compliant UUIDs', () => {
    const uuid1 = generateStableUuid();
    const uuid2 = generateStableUuid();

    assert.notEqual(uuid1, uuid2);
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    assert.match(uuid1, uuidRegex);
    assert.match(uuid2, uuidRegex);
  });

  it('creates a valid default device with sanitized properties', () => {
    const device = createInventoryDevice({
      name: '  LivingRoom-Router  ',
      category: 'router',
      isGateway: true,
      provenance: {
        source: 'manual',
        confidence: 'user-stated',
      },
      primaryIp: '192.168.1.1',
      rawMac: '00:14:22:01:23:45',
    });

    assert.equal(device.name, 'LivingRoom-Router');
    assert.equal(device.category, 'router');
    assert.equal(device.isGateway, true);
    assert.equal(device.network.primaryIp, '192.168.1.1');
    assert.equal(device.network.maskedMac, '00:14:22:XX:XX:XX');
    assert.equal(device.network.macVendorOUI, '00:14:22');
    assert.equal(device.evidenceState, 'user-confirmed');
    assert.ok(device.id.length > 0);

    const validation = validateInventoryDevice(device);
    assert.equal(validation.valid, true);
    assert.deepEqual(validation.errors, []);
  });

  it('rejects invalid device objects with descriptive errors', () => {
    const invalid1 = validateInventoryDevice(null);
    assert.equal(invalid1.valid, false);

    const invalid2 = validateInventoryDevice({
      id: '',
      name: '',
      category: 'invalid-cat',
    });
    assert.equal(invalid2.valid, false);
    assert.ok(invalid2.errors.length >= 3);
  });

  it('strictly rejects device objects containing leaked passwords or credentials', () => {
    const tainted = {
      id: generateStableUuid(),
      name: 'Tainted Device',
      category: 'router',
      evidenceState: 'user-confirmed',
      provenance: { source: 'manual', confidence: 'user-stated' },
      network: { primaryIp: '192.168.1.1' },
      interfaces: [],
      wifi_password: 'SecretPassword123!', // Prohibited credential leak!
    };

    const validation = validateInventoryDevice(tainted);
    assert.equal(validation.valid, false);
    assert.ok(validation.errors.some((e) => e.includes('prohibited sensitive credential')));
  });
});
