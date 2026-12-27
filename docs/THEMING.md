# NetDetect Theme Architecture (Light, Dark & System Mode)

> **Status:** Implemented (Phase 3.2)  
> **Source Files:** `src/styles/tokens.css`, `src/theme/themeStorage.ts`, `src/theme/ThemeContext.tsx`, `src/components/layout/ThemeSwitcher.tsx`, `index.html`

NetDetect supports **Light Mode** (*Warm Atelier & Precision Brass*), **Dark Mode** (*Midnight Atelier & Precision Brass*), and **System** preference tracking through CSS custom properties (`:root` and `:root[data-theme="dark"]`).

---

## 1. Palettes

### Light Mode — Warm Atelier & Precision Brass
- Main canvas (`--nd-bg-primary`): `#F8F7F4`
- Secondary surface (`--nd-bg-secondary`): `#EFECE6`
- Main cards (`--nd-surface`): `#FFFFFF`
- Hover surface (`--nd-surface-hover`): `#F6F4EE`
- Warm inset (`--nd-surface-stone`): `#F4F1EA`
- Dark technical inset (`--nd-surface-dark`): `#18191E`
- Primary text (`--nd-text-primary`): `#1A1D20`
- Secondary text (`--nd-text-secondary`): `#5A626A`
- Tertiary text (`--nd-text-tertiary`): `#8C95A0`
- Oxford Forest (`--nd-forest`): `#1B4332` (hover `#245842`)
- Precision Brass (`--nd-brass`): `#C28B38` (hover `#A37227`)
- Borders (`--nd-border-primary` / `--nd-border-subtle`): `#E2DDD5` / `#ECE8E1`
- Footer (`--nd-footer-bg`): `#0D231A`

### Dark Mode — Midnight Atelier & Precision Brass
- Main canvas (`--nd-bg-primary`): `#111713`
- Secondary surface (`--nd-bg-secondary`): `#171F1A`
- Main cards (`--nd-surface`): `#1C2620`
- Elevated surface (`--nd-surface-elevated`): `#222E27`
- Hover surface (`--nd-surface-hover`): `#29372F`
- Technical diagram inset (`--nd-surface-dark`): `#14171D`
- Primary text (`--nd-text-primary`): `#F1F3EF`
- Secondary text (`--nd-text-secondary`): `#B3BDB5`
- Tertiary text (`--nd-text-tertiary`): `#87948B`
- Luminous Forest (`--nd-forest`): `#6FAF8B` (hover `#8CC6A3`)
- Precision Brass (`--nd-brass`): `#D4A85E` (hover `#E0BA78`)
- Borders (`--nd-border-primary` / `--nd-border-subtle`): `#344139` / `#28342C`
- Footer (`--nd-footer-bg`): `#0B100D`

---

## 2. System Preference, Persistence & Anti-Flash

- **Default:** `system` (follows `prefers-color-scheme: dark` dynamically via `MediaQueryList` listener).
- **Persistence:** Stored locally in `localStorage` under `netdetect_theme_preference` with `{ schemaVersion: 1, preference: 'light' | 'dark' | 'system' }`. Invalid, outdated, or blocked storage falls back safely to `system`. No personal data is stored or transmitted.
- **Anti-Flash Boot:** An inline `<script>` in `index.html` resolves the initial `data-theme` and `color-scheme` on `<html>` before React mounts.
- **Toast Integration:** The root `<Toaster theme={resolvedTheme} />` in `src/App.tsx` automatically synchronizes Sonner toast styling with the active theme.

---

## 3. Adding New Themed Components

1. Always use semantic Tailwind/CSS variables (`bg-nd-bg`, `bg-nd-surface`, `text-nd-text`, `text-nd-text-secondary`, `border-nd-border`, `bg-nd-forest`, `text-nd-text-inverse`).
2. Avoid hardcoded `bg-white`, `bg-slate-*`, or `text-slate-*` on application surfaces.
3. Keep technical diagram canvases (`bg-nd-surface-dark`) legible with distinct borders (`border-nd-border-dark`) in both modes.
4. Respect `prefers-reduced-motion: reduce` (globally enforced in `src/index.css`).
