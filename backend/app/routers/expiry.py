from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import Inventory, MedicineBatch
from app.services.audit import log_audit
from app.services.expiry import get_expiry_intelligence
from app.services.forecasting import refresh_all_forecasts

router = APIRouter(prefix="/api/expiry", tags=["Expiry Intelligence"])


@router.get("")
def list_expiry(
    facility_id: int | None = None,
    status_filter: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    data = get_expiry_intelligence(db, facility_id=facility_id, status_filter=status_filter)
    if search:
        s = search.lower()
        data["items"] = [
            item for item in data["items"]
            if s in item["medicine_name"].lower()
            or s in item["batch_number"].lower()
            or s in item["facility_name"].lower()
        ]
    return data


@router.post("/{batch_id}/quarantine")
def toggle_quarantine_batch(
    batch_id: int,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    batch = db.query(MedicineBatch).filter(MedicineBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")
    if user.role == "FacilityManager" and user.facility_id is not None and batch.facility_id != user.facility_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="FacilityManager can only quarantine batches at their assigned facility.",
        )

    batch.is_quarantined = not batch.is_quarantined
    if batch.is_quarantined:
        # Deduct quarantined batch from usable inventory stock if not already deducted
        inv = (
            db.query(Inventory)
            .filter(Inventory.facility_id == batch.facility_id, Inventory.medicine_id == batch.medicine_id)
            .first()
        )
        if inv:
            inv.current_stock = max(0, inv.current_stock - batch.quantity)

    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="QUARANTINE_BATCH" if batch.is_quarantined else "UNQUARANTINE_BATCH",
        entity_type="MedicineBatch",
        entity_id=batch.id,
        details=f"Batch {batch.batch_number} quarantine set to {batch.is_quarantined}.",
    )
    db.commit()
    refresh_all_forecasts(db)
    return {"id": batch.id, "batch_number": batch.batch_number, "is_quarantined": batch.is_quarantined}
