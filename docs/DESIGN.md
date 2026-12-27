# NetDetect — Design System Specification (`DESIGN.md`)

**Visual Direction:** Warm Atelier & Precision Brass  
**Source of Truth:** [src/styles/tokens.css](file:///d:/Projects/NetDetect/src/styles/tokens.css) and [src/index.css](file:///d:/Projects/NetDetect/src/index.css)

---

## 1. Design Philosophy

NetDetect uses an editorial, architectural aesthetic (**Warm Atelier & Precision Brass**) built for technical clarity, trustworthiness, and calm legibility rather than generic dark-mode neon or SaaS templates.

---

## 2. Approved Color Palette

| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `--nd-bg-primary` | `#F8F7F4` | Warm Alabaster main page canvas |
| `--nd-bg-secondary` | `#EFECE6` | Soft Parchment secondary sections |
| `--nd-surface` | `#FFFFFF` | Crisp White primary card surface |
| `--nd-surface-stone` | `#F4F1EA` | Warm Stone recessed surfaces |
| `--nd-surface-dark` | `#18191E` | Graphite dark technical inset (code/CLI/telemetry panels) |
| `--nd-text-primary` | `#1A1D20` | Deep Charcoal primary text (~14.2:1 contrast on Alabaster) |
| `--nd-text-secondary` | `#5A626A` | Muted Slate secondary text (~5.8:1 contrast on White) |
| `--nd-text-tertiary` | `#8C95A0` | Mineral Grey subtle metadata & units |
| `--nd-forest` | `#1B4332` | Oxford Forest primary brand & primary CTA buttons |
| `--nd-forest-hover` | `#245842` | Oxford Forest hover state |
| `--nd-teal` / `--nd-brass` | `#C28B38` | Precision Brass secondary accent & active highlights |
| `--nd-status-online` | `#2D6A4F` | Forest Emerald (verified / healthy / reliable) |
| `--nd-status-warn` | `#D97706` | Warm Ochre (warning / degraded / preview notice) |
| `--nd-status-offline` | `#B91C1C` | Dark Crimson (error / critical / contradicted) |
| `--nd-border-primary` | `#E2DDD5` | 1px Hairline Stone architectural border |
| `--nd-footer-bg` | `#0D231A` | Deep Oxford Forest footer grounding |

---

## 3. Typography & Hierarchy

- **Headings & Body (`--nd-font-heading`, `--nd-font-sans`):** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Technical Values & Telemetry (`--nd-font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
- **Scale & Usage:** Numerical metrics (RTT, Mbps, jitter, IP/MAC masks, schema versions) use monospace with `tabular-nums` alignment and `<bdi>` / `dir="ltr"` isolation inside RTL views.

---

## 4. Layout, Spacing & Elevation

- **Content Widths:** `--nd-width-content: 1240px`, `--nd-width-narrow: 840px`, `--nd-width-wide: 1400px`.
- **Border Radius:** `--nd-radius-sm: 4px`, `--nd-radius-md: 8px`, `--nd-radius-lg: 12px`, `--nd-radius-xl: 16px`.
- **Shadows:** Matte, warm ambient shadows (`--nd-shadow-sm`, `--nd-shadow-md`, `--nd-shadow-lg`) with **zero neon glows** (`--nd-shadow-glow-teal: none`).
- **Dark Technical Insets:** Reserved strictly for recessed technical/code/telemetry blocks (`--nd-surface-dark` with `--nd-text-light-dark: #F4F1EA`), never as a full-page dark theme.

---

## 5. Components, Modals & Feedback Conventions

- **Navigation (`Navbar.tsx`):** Single-line desktop navigation at `1280px` / `1440px`; responsive mobile drawer below `lg`; language switcher (`aria-haspopup="true"`) with native script labels.
- **Modals (`Modal.tsx`, `DiagnosticsDashboardModal.tsx`):** Backdrop click and `Escape` dismissal, focus trap / restoration to trigger element, body scroll lock restored on close. Active diagnostic runs lock modal dismissal until completed or explicitly cancelled.
- **Toasts (`sonner`):** Single root `<Toaster position="top-right" richColors />` mounted in `src/App.tsx`, styled with Warm Atelier CSS variables. Only truthful state transitions fire toasts (e.g., silent `resetTest()` does not fire a cancellation toast).
- **Error Boundaries (`ErrorBoundary.tsx`):** Wraps root app and lazy sections (`EquipmentSection`, `TroubleshootingSection`, `DiagnosticsDashboardModal`) with a retryable fallback card.

---

## 6. Accessibility & RTL Requirements

- **RTL Support (`ar`, `ur`):** `<html lang="..." dir="rtl">` updated dynamically by `I18nContext`. Components use Tailwind logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `border-s-2`, `text-start`) rather than physical `ml-*`/`mr-*`.
- **Technical Isolation:** IP addresses, MAC masks, speeds, and protocol identifiers remain LTR via `<bdi>` / `dir="ltr"` so mixed-direction strings render accurately.
- **Responsive Targets:** Verified with zero horizontal overflow across `1440×900` (desktop), `1280×900` (compact desktop), `768×1024` (tablet), and `390×844` (mobile).

---

## 7. Anti-Patterns to Avoid

- No full-page dark Slate/Cobalt redesigns.
- No glassmorphism overlays, neon gradients, or glowing shadows.
- No decorative-only controls or synthetic/fabricated telemetry gauges.
- No emojis used as structural UI icons (`lucide-react` vector icons are used throughout).
- **HomeLab Map Studio Canvas:** Uses the approved dark technical inset `#18191E` exclusively for the interactive SVG diagram canvas to preserve node/edge legibility, while toolbars, modals, and inspector panels retain Warm Alabaster (`#F8F7F4`), Crisp White (`#FFFFFF`), Oxford Forest (`#1B4332`), and Precision Brass (`#C28B38`).
- **Dark Mode (Midnight Atelier & Precision Brass):** Activated via `:root[data-theme="dark"]` (`#111713` canvas, `#1C2620` cards, `#F1F3EF` text, `#6FAF8B` forest accent, `#D4A85E` brass accent, `#14171D` technical inset) with an anti-flash inline script in `index.html` and `ThemeSwitcher` (`light` / `dark` / `system`) in the navbar. See [Theming Guide](THEMING.md).
