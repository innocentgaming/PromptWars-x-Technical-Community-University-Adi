# MediStock AI — Accessibility Report (WCAG 2.2 AA)

## Implemented Improvements
1. **Accessible Modals (`frontend/src/components/ui.tsx`):** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, Tab/Shift+Tab focus trap, focus restoration on close, and Escape-key dismissal.
2. **Reduced Motion (`frontend/src/App.tsx`):** Wrapped application in `<MotionConfig reducedMotion="user">`.
3. **Skip Link & Navigation:** Added skip-to-main-content link (`#main-content`), `aria-current="page"`, semantic `<nav>`, `<header>`, `<main>`.
4. **Form Labels & Controls:** Associated `<label htmlFor>` / `id` across forms and added explicit `aria-label` to filter `<select>` controls across all pages.
5. **Live Regions & SVG Semantics:** Added `StatusBanner` (`role="alert"` / `aria-live`), and `role="img"` + `<title>` + `aria-label` on the Digital Twin `<svg>` (`frontend/src/pages/DigitalTwinPage.tsx`).

## Automated Verification
- `axe-core` scan executed in `frontend/src/test/App.test.tsx`: **0 violations** (note: `color-contrast` rule disabled in `jsdom` because `jsdom` does not compute CSS layout/styles).
- Keyboard Escape close and `role="dialog"` / `aria-modal="true"` verified in `App.test.tsx`.

## Manual Verification Limitations
- Live browser keyboard-only walkthrough, computed CSS contrast audit, and screen-reader (NVDA/JAWS) testing were not executed.
