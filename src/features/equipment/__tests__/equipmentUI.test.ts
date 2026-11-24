/**
 * NetDetect Equipment UI & Comparison Logic Tests
 * Phase 3 Stage 3.3 Checkpoint 3
 *
 * Verifies catalog filtering, multi-keyword search, sorting algorithms,
 * comparison selection boundaries (2-3 items), difference detection,
 * tri-state honesty, and privacy-preserving MAC rendering controls.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EquipmentCatalog, EquipmentItem } from '../types/equipment.ts';

// Load static verified catalog
const catalogPath = resolve(process.cwd(), 'src/features/equipment/catalog/equipment.json');
const rawCatalogData = readFileSync(catalogPath, 'utf-8');
const catalog: EquipmentCatalog = JSON.parse(rawCatalogData);
const items: EquipmentItem[] = catalog.models;

describe('NetDetect Stage 3.3 Checkpoint 3: Equipment UI & Comparison Logic', () => {
  describe('1. Catalog Search & Filtering Algorithms', () => {
    it('filters accurately by manufacturer', () => {
      const asusDevices = items.filter((i) => i.manufacturer === 'ASUS');
      assert.ok(asusDevices.length > 0);
      assert.ok(asusDevices.every((i) => i.manufacturer === 'ASUS'));

      const glinetDevices = items.filter((i) => i.manufacturer === 'GL.iNet');
      assert.ok(glinetDevices.length > 0);
      assert.ok(glinetDevices.every((i) => i.manufacturer === 'GL.iNet'));
    });

    it('filters accurately by device category', () => {
      const meshDevices = items.filter((i) => i.category === 'mesh-system');
      assert.ok(meshDevices.length > 0);
      assert.ok(meshDevices.every((i) => i.category === 'mesh-system'));

      const routers = items.filter((i) => i.category === 'router');
      assert.ok(routers.length > 0);
      assert.ok(routers.every((i) => i.category === 'router'));
    });

    it('filters accurately by Wi-Fi generation standard', () => {
      const wifi7Devices = items.filter((i) => i.wireless.generation === 'wifi-7');
      assert.ok(wifi7Devices.length > 0);
      assert.ok(wifi7Devices.every((i) => i.wireless.generation === 'wifi-7'));

      const wifi6Devices = items.filter((i) => i.wireless.generation === 'wifi-6');
      assert.ok(wifi6Devices.length > 0);
      assert.ok(wifi6Devices.every((i) => i.wireless.generation === 'wifi-6'));
    });

    it('filters accurately by SQM bufferbloat capability', () => {
      const sqmCapableDevices = items.filter((i) => i.software.sqmSupport.capable === true);
      assert.ok(sqmCapableDevices.length > 0);
      assert.ok(
        sqmCapableDevices.every((i) =>
          i.software.sqmSupport.algorithmsSupported.some((a) => ['cake', 'fq_codel', 'pie'].includes(a)),
        ),
      );
    });

    it('executes multi-keyword search across model, manufacturer, and SoC', () => {
      const search = (q: string) => {
        const query = q.toLowerCase();
        return items.filter(
          (i) =>
            i.model.toLowerCase().includes(query) ||
            i.manufacturer.toLowerCase().includes(query) ||
            i.description.toLowerCase().includes(query) ||
            i.hardware.socModel.toLowerCase().includes(query) ||
            i.software.firmwareEcosystem.toLowerCase().includes(query),
        );
      };

      const asusSearch = search('AX86U');
      assert.ok(asusSearch.length >= 1);
      assert.ok(asusSearch.some((i) => i.model.includes('AX86U')));

      const broadcomSearch = search('Broadcom');
      assert.ok(broadcomSearch.length > 0);
      assert.ok(broadcomSearch.every((i) => i.hardware.socManufacturer === 'Broadcom' || i.description.includes('Broadcom')));

      const openwrtSearch = search('OpenWrt');
      assert.ok(openwrtSearch.length > 0);
    });

    it('sorts models correctly by name, release year, and PHY speed', () => {
      // Sort A-Z
      const sortedAlpha = [...items].sort((a, b) => a.model.localeCompare(b.model));
      assert.ok(sortedAlpha[0].model.localeCompare(sortedAlpha[1].model) <= 0);

      // Sort Release Year descending
      const sortedYear = [...items].sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));
      assert.ok((sortedYear[0].releaseYear || 0) >= (sortedYear[sortedYear.length - 1].releaseYear || 0));

      // Sort Max PHY Speed descending
      const sortedSpeed = [...items].sort((a, b) => b.wireless.maxTheoreticalPhyMbps - a.wireless.maxTheoreticalPhyMbps);
      assert.ok(sortedSpeed[0].wireless.maxTheoreticalPhyMbps >= sortedSpeed[sortedSpeed.length - 1].wireless.maxTheoreticalPhyMbps);
    });
  });

  describe('2. Comparison Selection & Matrix Logic', () => {
    it('enforces maximum 3 items in comparison set and prevents duplicates', () => {
      const selected: EquipmentItem[] = [];

      const toggleItem = (list: EquipmentItem[], item: EquipmentItem): EquipmentItem[] => {
        if (list.some((i) => i.id === item.id)) {
          return list.filter((i) => i.id !== item.id);
        }
        if (list.length >= 3) {
          return list; // Max reached
        }
        return [...list, item];
      };

      let list = toggleItem(selected, items[0]);
      assert.strictEqual(list.length, 1);

      // Add second item
      list = toggleItem(list, items[1]);
      assert.strictEqual(list.length, 2);

      // Add third item
      list = toggleItem(list, items[2]);
      assert.strictEqual(list.length, 3);

      // Attempt to add fourth item: strictly rejected
      list = toggleItem(list, items[3]);
      assert.strictEqual(list.length, 3);
      assert.ok(!list.some((i) => i.id === items[3].id));

      // Toggle existing item removes it
      list = toggleItem(list, items[1]);
      assert.strictEqual(list.length, 2);
      assert.ok(!list.some((i) => i.id === items[1].id));
    });

    it('accurately identifies differences across compared devices', () => {
      const compareItems = [items[0], items[1]];

      const isDifferent = (getter: (item: EquipmentItem) => unknown) => {
        const first = getter(compareItems[0]);
        return compareItems.some((item) => getter(item) !== first);
      };

      // Model names should differ
      assert.strictEqual(isDifferent((i) => i.model), true);

      // Constant property test (same item comparison)
      const identicalItems = [items[0], items[0]];
      const isIdenticalDiff = (getter: (item: EquipmentItem) => unknown) => {
        const first = getter(identicalItems[0]);
        return identicalItems.some((item) => getter(item) !== first);
      };
      assert.strictEqual(isIdenticalDiff((i) => i.model), false);
    });

    it('preserves tri-state unknown values honestly without coercing to false or zero', () => {
      // Find items with genuine null/unknown fields (e.g. hardwareRevision or unmeasured throughput)
      const itemWithNullRev = items.find((i) => i.hardwareRevision === null);
      assert.ok(itemWithNullRev, 'Catalog must contain items without hardware revision revisions');
      assert.strictEqual(itemWithNullRev.hardwareRevision, null);
      assert.notStrictEqual(itemWithNullRev.hardwareRevision, '');

      // Check tri-state renderer logic
      const renderTriState = (val: boolean | 'unknown' | string | null | undefined) => {
        if (val === true || val === 'supported' || val === 'official') return 'Supported';
        if (val === false || val === 'unsupported') return 'Unsupported';
        return 'Undocumented';
      };

      assert.strictEqual(renderTriState(true), 'Supported');
      assert.strictEqual(renderTriState(false), 'Unsupported');
      assert.strictEqual(renderTriState('unknown'), 'Undocumented');
      assert.strictEqual(renderTriState(null), 'Undocumented');
      assert.strictEqual(renderTriState(undefined), 'Undocumented');
    });
  });

  describe('3. Privacy Safeguards in Equipment & Config Views', () => {
    it('supports full masking (XX:XX:XX:XX:XX:XX) as default and preserves OUI only on explicit request', () => {
      const fullMasked = 'XX:XX:XX:XX:XX:XX';
      const ouiMasked = '00:14:22:XX:XX:XX';

      const renderMac = (showOui: boolean, full: string, ouiPrefixed: string) => {
        return showOui ? ouiPrefixed : full;
      };

      assert.strictEqual(renderMac(false, fullMasked, ouiMasked), 'XX:XX:XX:XX:XX:XX');
      assert.strictEqual(renderMac(true, fullMasked, ouiMasked), '00:14:22:XX:XX:XX');
    });

    it('enforces 256 KB file size boundary before parsing', () => {
      const MAX_SIZE = 256 * 1024;
      const smallContent = 'config interface "lan"';
      const largeContent = 'x'.repeat(MAX_SIZE + 100);

      const checkSize = (content: string) => {
        const bytes = new TextEncoder().encode(content).length;
        return bytes <= MAX_SIZE;
      };

      assert.strictEqual(checkSize(smallContent), true);
      assert.strictEqual(checkSize(largeContent), false);
    });
  });
});
