# MediStock AI — Production Deployment Guide

See [STAGING_DEPLOYMENT_GUIDE.md](STAGING_DEPLOYMENT_GUIDE.md) and [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md). Production deployments require passing CI gates (`.github/workflows/ci.yml`), verified off-host PostgreSQL backup prior to `alembic upgrade head`, and `ENVIRONMENT=production` with `LOG_FORMAT=json`.

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
