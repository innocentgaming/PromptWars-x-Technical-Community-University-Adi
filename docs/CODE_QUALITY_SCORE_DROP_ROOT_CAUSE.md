# MediStock AI — Code Quality Score Drop Root Cause (`99/100` → `89/100`)

## 1. Git History Comparison
- **Prior `99/100` Code Quality Baseline:** Commit `335c493` (`docs/FINAL_EVALUATION_REPORT.md`, prior to deployment/UI feature commits `b0d5c88`..`c656e23`).
- **Commits Introduced After `335c493`:**
  - `b0d5c88`: `chore(deploy): add Render Blueprint (render.yaml) and normalize VITE_API_URL`
  - `c62e97e`: `chore(deploy): add Nginx /api proxy and SPA routing for production Docker`
  - `e840724` / `c30c616`: Render deployment & CORS updates
  - `c172382`: `feat(ui): add Outfit display typography, Dashboard Command Center, and Inventory CSV export`
  - `cf1071e`: `feat(expiry): add 90-day early expiry radar badge and CSV export`
  - `daf4d7a` / `c656e23` / `b86ad84`: Cold-start timeout & `LiveSimulationModal` fetch recovery fixes

## 2. Exact Verified Causes of the 10-Point Drop (`99` → `89`)

| # | File Path | Function / Component | Exact Problem | Why It Affects Code Quality | Severity | Fix |
|---|---|---|---|---|---|---|
| 1 | `frontend/tsconfig.app.json` | TypeScript `compilerOptions` | `"strict": true` was omitted from `tsconfig.app.json`, allowing implicit/unsafe typing (`any`, unnarrowed nulls) to pass `tsc -b`. | Weakens static type safety across the entire React app. | **High** | Enable `"strict": true` and fix all compiler errors. |
| 2 | `frontend/src/api/client.ts` | `api` methods & `request()` | `getMe`, `createFacility`, `getMedicines`, `getExpiry` (`summary`), `getTransfers`, `getReports`, `getSettings`, `updateThresholds`, `getSimulationState`, `executeSimulationTransfer`, `resetSimulation`, `getAnomalies`, `runLpOptimizer`, `ragAsk` returned/accepted `any`; `catch (err: any)` used; bare Render host `medistock-api-sb2p` failed normalization. | Unsafe `any` bypasses compile-time contract checks between backend schemas and frontend consumers. | **High** | Define strict interfaces in `types/index.ts`, add `getErrorMessage(err: unknown)` and `normalizeApiBase()`. |
| 3 | `frontend/src/pages/InventoryPage.tsx` & `frontend/src/pages/ExpiryPage.tsx` | `exportCsv` / `exportExpiryCsv` (introduced in `c172382` & `cf1071e`) | Duplicated CSV escaping (`"` quoting), `Blob`, `URL.createObjectURL`, and anchor download logic in two page components. | Violates DRY; doubles maintenance and escaping bug surface. | **Medium** | Extract shared `downloadCsv()` helper into `frontend/src/lib/utils.ts`. |
| 4 | `frontend/src/pages/DashboardPage.tsx` | `DashboardPage` (modified in `c172382`) | Used `useState<any>(null)`, multiple `(entry: any)`/`(fc: any)` callbacks, and `loading && !data` check that failed TypeScript narrowing for `kpis`. | Unsafe types and fragile nullability guards. | **Medium** | Use `DashboardData` type, narrow `!data \|\| !kpis`, and add `.catch()` error state. |
| 5 | `frontend/src/components/LiveSimulationModal.tsx` | `LiveSimulationModal` | Rendered `Loading simulation state...` indefinitely after API fetch failure (`!state` masked `error`), lacked `Retry`/`Close` recovery, and used `any` state/errors. | Broken error state machine and unmount safety risk. | **High** | Distinct `fetching`, `error` (`Retry`/`Close`), `not-ready`, and loaded UI states + `mountedRef` + strict types. |
| 6 | `frontend/src/pages/*.tsx` | `ReportsPage`, `DigitalTwinPage`, `DecisionAIPage`, `ExpiryPage`, `SettingsPage` | `useEffect` calls used `.then(...)` without `.catch(...)` or `active` unmount cleanup. | Risk of unhandled promise rejections and post-unmount `setState` warnings. | **Medium** | Add `active` cleanup flag and `.catch()` error handling consistently. |
| 7 | `frontend/src/App.tsx` & `DashboardPage.tsx` | Responsive shell header & `<select>` | Non-wrapping `h-16` header + unconstrained `<select>` caused `667px` horizontal overflow at `390x844` and `720x450` zoom. | Layout defect on narrow viewports / 200% zoom. | **Medium** | Add `min-h-16 flex-wrap`, `overflow-x-hidden`, and `max-w-full min-w-0`. |
