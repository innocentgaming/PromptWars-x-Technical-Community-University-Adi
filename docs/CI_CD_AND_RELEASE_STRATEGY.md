# MediStock AI — CI/CD & Release Strategy

- **Automated CI Gates (`.github/workflows/ci.yml`):**
  - `backend-ci`: `ruff check`, `pip-audit -r backend/requirements.txt`, Alembic `upgrade head -> downgrade base -> upgrade head`, `pytest --cov=app`.
  - `frontend-ci`: `npm ci`, `npm audit --audit-level=high`, `npm run lint` (`oxlint`), `npx vitest run --coverage`, `npm run build` (`tsc -b && vite build`).
- **Least Privilege & Branch Protection:** Workflow runs with `permissions: contents: read`. Require passing `backend-ci` and `frontend-ci` checks before merging to `main`; use annotated git tags (`vX.Y.Z`) for releases.
- **Local Gate Script:** [production_readiness_gate.ps1](file:///d:/tcu%20hack/scripts/production_readiness_gate.ps1).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
