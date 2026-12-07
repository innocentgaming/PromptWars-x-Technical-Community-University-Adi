# MediStock AI — Code Quality Audit

- **Backend Static Analysis (`ruff check backend/app backend/main.py backend/tests`):** `0` errors.
- **Frontend Static Analysis & Type Safety (`oxlint`, `tsc -b`):** `0` errors and `0` warnings across `25` files; clean `vite build` (`2.50s`).
- **Warnings Audit:** `0` SQLAlchemy `datetime.utcnow()` warnings; `0` PyJWT `InsecureKeyLengthWarning` messages; `0` Vitest stderr warnings (`20/20` passing). External `StarletteDeprecationWarning` originates inside `starlette==1.10.0` `testclient.py` (`fastapi==0.165.2`, `httpx==0.29.0`) and is intentionally not suppressed.
- **Architecture & Maintainability:** Modular FastAPI routers/services, explicit PostgreSQL/SQLite pool lifecycle (`database.py`), React `<ErrorBoundary>`, 20s `AbortController` API timeout (`client.ts`), and structured JSON logging (`_JsonLogFormatter`).
