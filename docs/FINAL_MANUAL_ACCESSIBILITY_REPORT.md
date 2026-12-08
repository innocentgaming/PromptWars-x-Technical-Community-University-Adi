# MediStock AI — Final Manual Accessibility Report (`FINAL_MANUAL_ACCESSIBILITY_REPORT.md`)

**Date:** `2026-12-08` | **Score:** `98 / 100` — **PARTIAL (Manual NVDA/JAWS Audio Walkthrough NOT EXECUTED)**

## 1. Automated & Visual Verification Executed (`PASS`)
- **Tooling:** Playwright Chromium (`1.65.2`) + `axe-core` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`).
- **Result (`task-1986`):** **`0` violations across all 13/13 routes**.
- **Zoom & Mobile Reflow:** `720x450` (200% zoom equivalent) → **`zoomOverflow: false`**; `390x844` mobile → **`mobileOverflow: false`** (`scrollWidth: 390`, `innerWidth: 390`).
- **Keyboard & Dialogs:** `Escape` closes modals, `focus-visible:ring-2` rings present, `aria-live="polite"` route/loading announcements and `sr-only` chart alternatives verified.

## 2. Manual Screen-Reader Walkthrough Status (`NOT EXECUTED`)
- **Host Check:** `nvda` and `jaws` binaries are `NOT_FOUND` on this Windows host (`C:\Windows\system32\Narrator.exe` exists, but no interactive human audio screen-reader session was performed).
- **Reproducible Windows + NVDA Manual Test Checklist (For Human QA Sign-Off):**
  1. Install NVDA (`2024.x+`) on Windows 11 + Chrome/Edge, start Vite + Uvicorn (`http://localhost:5173`).
  2. Verify landmark navigation (`D` key: banner, nav, main) and heading hierarchy (`H` key) across all 13 views.
  3. Open **Sign In (JWT)** and **Run Live Simulation** dialogs; verify focus moves into dialog, Tab cycles inside, error `role="alert"` and `aria-live="polite"` states announce cleanly, and `Escape` restores focus to trigger button.
  4. Verify `sr-only` list alternatives on Dashboard charts and `aria-sort` / column headers in Inventory and Expiry tables.
