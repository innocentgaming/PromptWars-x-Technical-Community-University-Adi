# MediStock AI — Live Simulation Fetch Fix Report

## 1. Root Cause Analysis
1. **Router Registration (`backend/app/routers/ai.py`, `backend/main.py`):** All three simulation endpoints (`GET /api/simulation/state`, `POST /api/simulation/execute`, `POST /api/simulation/reset`) already exist in `backend/app/routers/ai.py` and are live in `https://medistock-api-sb2p.onrender.com/openapi.json`.
2. **Cold-Start Timeout (`frontend/src/api/client.ts`):** Render Free Tier services spin down after inactivity and take ~31s to cold-start. The previous `20s` `AbortController` timeout aborted requests during cold-start, triggering `Failed to fetch`.
3. **Stuck Loading Fallback (`frontend/src/components/LiveSimulationModal.tsx`):** When `api.getSimulationState()` failed, `LiveSimulationModal` set `error` while leaving `state === null`, causing the modal to display `Loading simulation state...` indefinitely with no **Retry** or **Close** action.

## 2. Fixes Implemented
- **`frontend/src/api/client.ts`:** Normalized `VITE_API_URL` (trailing-slash cleanup + `https://` prefix for Render hosts), increased timeout to `60s`, and added explicit error classification for `AbortError` (timeout) vs `TypeError` (network/CORS) vs HTTP `4xx`/`5xx`.
- **`frontend/src/components/LiveSimulationModal.tsx`:** Added distinct `fetching` vs `error` vs `not-ready` vs `loaded` UI states, **Retry** + **Close** buttons on failure, duplicate-click guards (`if (loading) return;`), and `mountedRef` unmount safety.
- **`render.yaml`:** Included `https://medistock-web-l55h.onrender.com` in `CORS_ORIGINS`.

## 3. Live & Automated Verification Evidence
- **Live Render OpenAPI:** `https://medistock-api-sb2p.onrender.com/openapi.json` → `['/api/simulation/state', '/api/simulation/execute', '/api/simulation/reset']`.
- **Live Render Health & Simulation:** `GET /api/health` → `200`, `GET /api/simulation/state` → `200` with `Access-Control-Allow-Origin: https://medistock-web-l55h.onrender.com`.
- **Frontend (`vitest --coverage`):** `22 passed, 0 failed` (`LiveSimulationModal.tsx` `93.75%` lines, `client.ts` `92.78%` lines), `0` `oxlint` errors/warnings, `vite build` clean.
- **Backend (`pytest`):** `test_procurement_and_api.py` + `test_security.py` (`10/10` passing).
