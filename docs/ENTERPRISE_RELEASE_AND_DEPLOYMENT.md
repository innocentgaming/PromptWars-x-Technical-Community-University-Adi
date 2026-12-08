# MediStock AI 2.0 — Enterprise Release & Deployment (`ENTERPRISE_RELEASE_AND_DEPLOYMENT.md`)

- **Implemented & Tested:** Locked `frontend/package-lock.json` and `backend/requirements.txt`, Alembic `upgrade head → downgrade base → upgrade head`, `render.yaml` Blueprint, non-root `backend/Dockerfile` + `frontend/Dockerfile` (`nginx.conf`), `scripts/production_readiness_gate.ps1`, `.github/workflows/ci.yml`, and `.github/workflows/live-infrastructure-tests.yml`.
- **Verified Live:** Render API (`medistock-api-sb2p.onrender.com`) healthy; frontend (`medistock-web-l55h.onrender.com`) awaiting `git push origin main` to deploy latest commits.
- **Blocked Locally:** Docker image build/run (`docker` `NOT_FOUND` on Windows host).
