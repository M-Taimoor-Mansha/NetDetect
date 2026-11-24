import type { LocaleMeta } from './types.ts';

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', region: 'Global', status: 'complete' },
  { code: 'zh-Hans', name: 'Chinese (Simplified)', nativeName: '简体中文', dir: 'ltr', region: 'China / Global', status: 'preview' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', region: 'India', status: 'preview' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr', region: 'Spain / Latin America', status: 'preview' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', region: 'Middle East / North Africa', status: 'preview' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr', region: 'France / Global', status: 'preview' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr', region: 'Bangladesh / India', status: 'preview' },
  { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)', dir: 'ltr', region: 'Brazil', status: 'preview' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr', region: 'Indonesia', status: 'preview' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl', region: 'Pakistan / South Asia', status: 'preview' },
];
