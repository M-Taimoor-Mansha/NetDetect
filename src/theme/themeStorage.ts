export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'netdetect_theme_preference';
export const THEME_SCHEMA_VERSION = 1;

interface StoredThemePayload {
  schemaVersion: number;
  preference: ThemePreference;
}

export function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function readThemePreference(): ThemePreference {
  if (typeof window === 'undefined' || !window.localStorage) {
    return 'system';
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return 'system';
    const parsed = JSON.parse(raw) as Partial<StoredThemePayload>;
    if (
      parsed &&
      parsed.schemaVersion === THEME_SCHEMA_VERSION &&
      isValidThemePreference(parsed.preference)
    ) {
      return parsed.preference;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePreference(preference: ThemePreference): boolean {
  if (!isValidThemePreference(preference)) return false;
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const payload: StoredThemePayload = {
      schemaVersion: THEME_SCHEMA_VERSION,
      preference,
    };
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === 'light') return 'light';
  if (preference === 'dark') return 'dark';
  return systemPrefersDark ? 'dark' : 'light';
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}
