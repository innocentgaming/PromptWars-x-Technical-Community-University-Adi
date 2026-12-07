# MediStock AI — Final Accessibility & Manual AT Report

See [ACCESSIBILITY_AUDIT.md](ACCESSIBILITY_AUDIT.md) and [MANUAL_ACCESSIBILITY_VALIDATION.md](MANUAL_ACCESSIBILITY_VALIDATION.md).
- **Automated WCAG 2.2 AA (`axe-core` + Playwright Chromium):** **`0` violations across all 13 live routes**, keyboard Tab/Enter nav, modal focus trap + `Escape` + focus restoration, `sr-only` chart alternatives, `aria-live` announcements, `prefers-reduced-motion`, `0` overflow (`1440x900`, `720x450`, `390x844`).
- **Manual Screen-Reader Audio Walkthrough (NVDA/JAWS):** **`NOT EXECUTED`** (`nvda: NOT_FOUND` on Windows host).
