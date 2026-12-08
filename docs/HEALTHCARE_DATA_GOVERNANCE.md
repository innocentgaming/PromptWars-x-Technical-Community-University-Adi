# MediStock AI 2.0 — Healthcare Data Governance (`HEALTHCARE_DATA_GOVERNANCE.md`)

- **Data Classification:** `Public` (static UI shell), `Internal` (aggregate facility metrics, anonymized consumption trends), `Confidential` (supplier lead times, user accounts, audit logs), `Restricted` (JWT signing keys, DB credentials — never logged or exposed).
- **Privacy & Integrity:** Zero patient-identifiable PII is collected; only facility-level medicine inventory, batch expiry, and consumption counts are stored. DB check constraints prevent negative inventory; `downloadCsv()` sanitizes/quotes CSV exports.
- **Compliance Scope:** Simulated dataset only; no HIPAA/GDPR/clinical certification claimed.
