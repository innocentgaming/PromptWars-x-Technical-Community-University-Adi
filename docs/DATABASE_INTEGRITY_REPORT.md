# MediStock AI — Database Integrity Report

## Schema & Constraints (`backend/app/models.py`)
- **13 Normalized Entities:** `HealthcareFacility`, `Medicine`, `Inventory`, `MedicineBatch`, `ConsumptionHistory`, `Supplier`, `PurchaseOrder`, `RedistributionProposal`, `TransferRecord`, `Alert`, `Forecast`, `User`, `AuditLog`.
- **Database-Level Invariants:**
  - `UniqueConstraint("facility_id", "medicine_id")` on `Inventory` and `Forecast`.
  - `CheckConstraint("current_stock >= 0")` and `CheckConstraint("safety_stock >= 0")` on `Inventory`.
  - `CheckConstraint("quantity > 0")` on `PurchaseOrder` and `RedistributionProposal`.
  - SQLite `PRAGMA foreign_keys=ON` enabled on every connection (`database.py`).
- **Timezone Awareness:** All timestamps use `datetime.now(timezone.utc)`.

## Migrations (`backend/alembic/`)
- Initial migration `bd584e1228cd_initial_schema.py` generated and verified with `alembic upgrade head` → `alembic downgrade base` → `alembic upgrade head`.
- `CheckConstraint` enforcement verified in `test_agent_failure_isolation_request_id_and_db_check_constraint` (`IntegrityError` on negative stock).
