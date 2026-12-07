# MediStock AI — Manual & Automated Accessibility Validation

See also [ACCESSIBILITY_AUDIT.md](ACCESSIBILITY_AUDIT.md).
- **Automated (`PASS`):** Live Playwright Chromium + `axe-core` WCAG 2.2 AA (`0` violations across all 13 routes including `color-contrast`), keyboard Tab/Enter navigation, modal focus trap + `Escape` + focus restoration, `sr-only` chart alternatives, `aria-live` route announcements, and `0` overflow across `1440x900`, `720x450` (200% zoom), and `390x844` mobile.
- **Manual Screen-Reader Walkthrough (`NOT EXECUTED`):** NVDA/JAWS software is not installed on this Windows host (`nvda: NOT_FOUND`), so manual audio walkthrough remains pending before claiming full manual AT sign-off.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
