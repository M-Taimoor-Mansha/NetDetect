import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_SCHEMA_VERSION,
  THEME_STORAGE_KEY,
  isValidThemePreference,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
} from '../themeStorage.ts';

function installMockStorage(throwing = false) {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => {
      if (throwing) throw new Error('Storage blocked');
      return store.has(k) ? store.get(k)! : null;
    },
    setItem: (k: string, v: string) => {
      if (throwing) throw new Error('Storage blocked');
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  (globalThis as Record<string, unknown>).window = { localStorage: mockLocalStorage };
  return store;
}

describe('Theme Preference & Resolution', () => {
  beforeEach(() => {
    installMockStorage(false);
  });

  it('defaults to system when no stored preference exists', () => {
    assert.equal(readThemePreference(), 'system');
  });

  it('validates and persists light, dark, and system preferences', () => {
    assert.equal(isValidThemePreference('light'), true);
    assert.equal(isValidThemePreference('dark'), true);
    assert.equal(isValidThemePreference('system'), true);
    assert.equal(isValidThemePreference('neon'), false);

    assert.equal(writeThemePreference('dark'), true);
    assert.equal(readThemePreference(), 'dark');

    assert.equal(writeThemePreference('light'), true);
    assert.equal(readThemePreference(), 'light');

    assert.equal(writeThemePreference('system'), true);
    assert.equal(readThemePreference(), 'system');
  });

  it('rejects outdated schema versions and malformed values safely', () => {
    const store = installMockStorage(false);
    store.set(THEME_STORAGE_KEY, JSON.stringify({ schemaVersion: 99, preference: 'dark' }));
    assert.equal(readThemePreference(), 'system');

    store.set(THEME_STORAGE_KEY, '{bad json');
    assert.equal(readThemePreference(), 'system');

    store.set(
      THEME_STORAGE_KEY,
      JSON.stringify({ schemaVersion: THEME_SCHEMA_VERSION, preference: 'invalid' })
    );
    assert.equal(readThemePreference(), 'system');
  });

  it('handles blocked localStorage gracefully without throwing', () => {
    installMockStorage(true);
    assert.equal(readThemePreference(), 'system');
    assert.equal(writeThemePreference('dark'), false);
  });

  it('resolves system preference accurately', () => {
    assert.equal(resolveTheme('system', true), 'dark');
    assert.equal(resolveTheme('system', false), 'light');
    assert.equal(resolveTheme('light', true), 'light');
    assert.equal(resolveTheme('dark', false), 'dark');
  });
});
