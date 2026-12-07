# MediStock AI — Accessibility Report (WCAG 2.2 AA)

## Implemented Controls
- **Dialog & Focus Management (`frontend/src/components/ui.tsx`):** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, Tab/Shift+Tab focus trap, Escape-key close, and focus restoration.
- **Motion & Navigation (`frontend/src/App.tsx`):** `<MotionConfig reducedMotion="user">`, skip-to-main-content link (`#main-content`), `aria-current="page"`, semantic `<nav>`, `<header>`, `<main>`.
- **Forms, Filters & Live Regions:** `<label htmlFor>` / `id` pairings, `aria-label` on every `<select>` filter across all pages, `StatusBanner` (`role="alert"` / `aria-live`).
- **Digital Twin SVG (`frontend/src/pages/DigitalTwinPage.tsx`):** `role="img"`, `aria-label`, and `<title>`.

## Verification
- **Automated `axe-core` (jsdom, `App.test.tsx` & `Pages.test.tsx`):** **0 violations** (`color-contrast` excluded in `jsdom`).
- **Live Browser Playwright + `axe-core` WCAG 2.2 AA Verification (All 13 Routes, `1440x900` desktop, `720x450` 200% zoom, `390x844` mobile):**
  - **`0` `axe-core` violations across all 13 routes** (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, including `color-contrast`), `0` console errors, `0` uncaught page errors.
  - Caught and fixed during audit: unnamed Send icon button on `DecisionAIPage`, Recharts `Tooltip` contrast on `DashboardPage` & `ReportsPage`, `text-rose-600` contrast on `ExpiryPage` & `DecisionAIPage`, `bg-rose-500` heatmap contrast + keyboard-focusable scrollable region (`tabIndex={0}`) on `ReportsPage`, and added `aria-live="polite"` route announcements (`App.tsx`) + global `:focus-visible` & `prefers-reduced-motion` rules (`index.css`).
  - Verified `<main>`, `<nav>`, `<h1>` (`1` per route), keyboard-only Tab/Enter navigation, modal Tab focus trap + `Escape` close + focus restoration, and zero horizontal overflow across desktop, 200% zoom, and mobile.
- **Remaining Manual Limitation:** Live NVDA/JAWS screen-reader audio walkthrough was not executed in this environment.
