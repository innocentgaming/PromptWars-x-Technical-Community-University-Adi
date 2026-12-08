# MediStock AI — Final Live Deployment Report (`FINAL_LIVE_DEPLOYMENT_REPORT.md`)

**Date:** `2026-12-08` | **Backend:** `https://medistock-api-sb2p.onrender.com` | **Frontend:** `https://medistock-web-l55h.onrender.com`

## 1. Live Render Verification
- **Cold-Start Observation:** First uncached request after Render free-tier spin-down timed out at `60s` (`task-2096`), confirming why increasing the frontend timeout and adding Retry UI was essential.
- **Warm Live Endpoint Responses (verified post-wakeup):**
  - `GET https://medistock-api-sb2p.onrender.com/api/health` → **`200`**, `ACAO=https://medistock-web-l55h.onrender.com`
  - `GET https://medistock-api-sb2p.onrender.com/api/ready` → **`200`**, `ACAO=https://medistock-web-l55h.onrender.com`
  - `GET https://medistock-api-sb2p.onrender.com/api/simulation/state` → **`200`**, `ACAO=https://medistock-web-l55h.onrender.com`
  - `GET https://medistock-web-l55h.onrender.com` → **`200`** (`HAS_ROOT=True`, `HAS_TITLE=True`)

## 2. Root Cause of Production `Failed to fetch` & Remediation Status
- **Root Causes Found:** (1) `VITE_API_URL` on `medistock-web-l55h` was set to bare `medistock-api-sb2p` (missing `.onrender.com`), (2) `20s` client timeout aborted during Render cold-starts, (3) `LiveSimulationModal.tsx` stayed on `Loading simulation state...` after fetch failure.
- **Fixes Committed Locally on `main`:** `normalizeApiBase()` resolves bare Render service names to `https://<name>.onrender.com`, `60s` timeout + explicit timeout/CORS/network error classification, and distinct `Retry`/`Close` error recovery UI.
- **Remaining Action:** Run `git push origin main` so Render rebuilds `medistock-web-l55h` with the latest commits.
