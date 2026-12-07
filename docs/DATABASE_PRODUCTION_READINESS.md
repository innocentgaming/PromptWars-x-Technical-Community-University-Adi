# MediStock AI — Database Production Readiness

- **Engine Configuration (`backend/app/database.py`):**
  - **PostgreSQL:** `pool_pre_ping=True`, `pool_size=10`, `max_overflow=20`, `pool_timeout=30`, `pool_recycle=1800`.
  - **SQLite (dev/test):** `check_same_thread=False` + `PRAGMA foreign_keys=ON`.
- **Integrity & Concurrency:** `CheckConstraint`s (`current_stock >= 0`, `safety_stock >= 0`, `quantity > 0`), unique constraints (`uq_facility_medicine`, `uq_forecast_fac_med`), UTC-aware timestamps (`DateTime(timezone=True)`), and atomic conditional `UPDATE ... WHERE approval_status = 'Pending'` + `_approval_lock`.
- **Verified:** Alembic `upgrade head -> downgrade base -> upgrade head` (`bd584e1228cd`) on clean SQLite; 4-thread duplicate approval test (`test_concurrent_duplicate_approvals_only_one_succeeds`).
- **Blocked:** Live PostgreSQL container execution (`psql`/`docker` unavailable on host).

---
*Verified: 2026-12-07 | MediStock AI Engineering Audit*
