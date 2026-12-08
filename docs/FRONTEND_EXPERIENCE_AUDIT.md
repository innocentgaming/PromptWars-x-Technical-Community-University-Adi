# MediStock AI — Frontend Experience Audit (`FRONTEND_EXPERIENCE_AUDIT.md`)

**Date:** `2026-12-08` | **Verification:** `tsc -b` (`strict: true`), `oxlint` (`0/25`), `vitest`, Playwright 13-route E2E

## Findings & Improvements Implemented
- **Eliminated Infinite Loading / Silent Failures:** Added `loadError` + **Retry** button (`role="alert"`) to `DashboardPage.tsx`, `ReportsPage.tsx`, `DigitalTwinPage.tsx`, and `LiveSimulationModal.tsx`.
- **Strict API Contract & Recovery:** Centralized `normalizeApiBase()`, `getErrorMessage()`, `60s` Render cold-start timeout, and distinct timeout/network/CORS vs HTTP error messages in `frontend/src/api/client.ts`.
- **Zero-Overflow Responsive Shell:** Fixed header flex-wrapping and `<select>` width constraints in `App.tsx` and `DashboardPage.tsx` (`0` overflow at `720x450` and `390x844`).
- **DRY Export Utility:** Consolidated duplicated CSV export code into `downloadCsv()` in `frontend/src/lib/utils.ts`.
