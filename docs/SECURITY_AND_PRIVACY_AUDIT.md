# MediStock AI — Security & Privacy Audit

## Data Privacy & Healthcare Compliance
- **Zero Patient Data (PHI/PII):** All 13 database tables store only facility-level aggregate medicine inventory, batch numbers, and synthetic daily consumption counts.
- **Synthetic Data Labeling:** Every UI header (`Simulated Healthcare Network Data`) and documentation explicitly labels all data as synthetic.
- **Secret Hygiene:** `JWT_SECRET_KEY` and `GEMINI_API_KEY` are read from environment/`.env` (gitignored via `.gitignore`), never committed or exposed to frontend code.

## Security Controls Verified
- `HS256` JWT (`iss`, `aud`, `exp`, `iat`, `sub`) + `scrypt` password hashing + constant-time `hmac.compare_digest`.
- Server-side RBAC (`Admin`, `FacilityManager`, `Viewer`) and facility isolation across all mutating endpoints.
- Production startup guard (`ENVIRONMENT=production` rejects default `JWT_SECRET_KEY` and blocks `POST /api/simulation/reset`).
- Bounded per-IP rate limiting (`429`), CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
