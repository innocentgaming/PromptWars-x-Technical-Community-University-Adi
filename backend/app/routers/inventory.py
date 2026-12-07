from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import Forecast, HealthcareFacility, Inventory, Medicine, MedicineBatch, Supplier
from app.schemas import InventoryOut, InventoryUpdate, MedicineOut
from app.services.audit import log_audit
from app.services.forecasting import refresh_all_forecasts

router = APIRouter(prefix="/api", tags=["Inventory & Medicines"])


@router.get("/medicines", response_model=list[MedicineOut])
def list_medicines(category: str | None = None, search: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Medicine)
    if category and category != "All":
        q = q.filter(Medicine.category == category)
    meds = q.order_by(Medicine.sku.asc()).all()
    if search:
        s = search.lower()
        meds = [m for m in meds if s in m.name.lower() or s in m.generic_name.lower() or s in m.sku.lower()]
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    return [
        MedicineOut(
            **{k: getattr(m, k) for k in [
                "id", "sku", "name", "generic_name", "category", "dosage_form",
                "unit", "storage_requirement", "requires_cold_chain", "unit_cost", "is_essential", "supplier_id"
            ]},
            supplier_name=suppliers[m.supplier_id].name if m.supplier_id in suppliers else None,
            supplier_lead_time_days=suppliers[m.supplier_id].lead_time_days if m.supplier_id in suppliers else None,
        )
        for m in meds
    ]


@router.get("/inventory", response_model=list[InventoryOut])
def list_inventory(
    facility_id: int | None = None,
    category: str | None = None,
    risk_level: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Inventory)
    if facility_id is not None:
        q = q.filter(Inventory.facility_id == facility_id)
    inventories = q.all()

    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {m.id: m for m in db.query(Medicine).all()}
    forecasts = {(f.facility_id, f.medicine_id): f for f in db.query(Forecast).all()}

    results = []
    for inv in inventories:
        fac = facilities[inv.facility_id]
        med = medicines[inv.medicine_id]
        fc = forecasts.get((inv.facility_id, inv.medicine_id))

        if category and category != "All" and med.category != category:
            continue
        r_lvl = fc.risk_level if fc else "Low"
        if risk_level and risk_level != "All" and r_lvl != risk_level:
            continue
        if search:
            s = search.lower()
            if not (s in med.name.lower() or s in med.sku.lower() or s in fac.name.lower() or s in fac.code.lower()):
                continue

        results.append(
            InventoryOut(
                id=inv.id,
                facility_id=inv.facility_id,
                facility_name=fac.name,
                facility_code=fac.code,
                medicine_id=inv.medicine_id,
                medicine_name=med.name,
                medicine_sku=med.sku,
                category=med.category,
                unit=med.unit,
                requires_cold_chain=med.requires_cold_chain,
                current_stock=inv.current_stock,
                safety_stock=inv.safety_stock,
                reorder_point=inv.reorder_point,
                max_stock=inv.max_stock,
                avg_daily_consumption=inv.avg_daily_consumption,
                incoming_order_qty=inv.incoming_order_qty,
                storage_location=inv.storage_location,
                last_updated=inv.last_updated,
                days_remaining=fc.predicted_days_remaining if fc else None,
                risk_level=r_lvl,
            )
        )

    results.sort(key=lambda r: (r.days_remaining if r.days_remaining is not None else 999.0))
    return results


@router.patch("/inventory/{inventory_id}", response_model=InventoryOut)
def update_inventory(
    inventory_id: int,
    payload: InventoryUpdate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    inv = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory record not found.")

    if user.role == "FacilityManager" and user.facility_id is not None and inv.facility_id != user.facility_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="FacilityManager can only update inventory for their assigned facility.",
        )

    old_stock = inv.current_stock
    inv.current_stock = payload.current_stock
    if payload.safety_stock is not None:
        inv.safety_stock = payload.safety_stock
    if payload.incoming_order_qty is not None:
        inv.incoming_order_qty = payload.incoming_order_qty
    if payload.storage_location is not None:
        inv.storage_location = payload.storage_location

    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="UPDATE_INVENTORY",
        entity_type="Inventory",
        entity_id=inv.id,
        details=f"Updated stock from {old_stock} to {inv.current_stock} (safety_stock={inv.safety_stock}).",
    )
    db.commit()
    refresh_all_forecasts(db)
    db.refresh(inv)

    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == inv.facility_id).first()
    med = db.query(Medicine).filter(Medicine.id == inv.medicine_id).first()
    fc = db.query(Forecast).filter(Forecast.facility_id == inv.facility_id, Forecast.medicine_id == inv.medicine_id).first()

    return InventoryOut(
        id=inv.id,
        facility_id=inv.facility_id,
        facility_name=fac.name,
        facility_code=fac.code,
        medicine_id=inv.medicine_id,
        medicine_name=med.name,
        medicine_sku=med.sku,
        category=med.category,
        unit=med.unit,
        requires_cold_chain=med.requires_cold_chain,
        current_stock=inv.current_stock,
        safety_stock=inv.safety_stock,
        reorder_point=inv.reorder_point,
        max_stock=inv.max_stock,
        avg_daily_consumption=inv.avg_daily_consumption,
        incoming_order_qty=inv.incoming_order_qty,
        storage_location=inv.storage_location,
        last_updated=inv.last_updated,
        days_remaining=fc.predicted_days_remaining if fc else None,
        risk_level=fc.risk_level if fc else None,
    )


class BatchIngestRequest(BaseModel):
    facility_id: int
    medicine_id: int
    batch_number: str = Field(min_length=3, max_length=64)
    manufacturing_date: date
    expiry_date: date
    quantity: int = Field(gt=0)
    storage_location: str = "Receiving Bay"


@router.post("/inventory/ingest", status_code=status.HTTP_201_CREATED)
def ingest_inventory_batch(
    payload: BatchIngestRequest,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    if user.role == "FacilityManager" and user.facility_id is not None and payload.facility_id != user.facility_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="FacilityManager can only ingest inventory for their assigned facility.",
        )
    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.facility_id).first()
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not fac or not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facility or medicine not found.")
    if payload.expiry_date <= payload.manufacturing_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Expiry date must be after manufacturing date.")
    if med.requires_cold_chain and not fac.has_cold_chain:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Facility lacks required cold-chain storage.")

    batch = MedicineBatch(
        facility_id=fac.id,
        medicine_id=med.id,
        batch_number=payload.batch_number,
        manufacturing_date=payload.manufacturing_date,
        expiry_date=payload.expiry_date,
        quantity=payload.quantity,
        storage_location=payload.storage_location,
        is_quarantined=False,
    )
    db.add(batch)

    inv = db.query(Inventory).filter(Inventory.facility_id == fac.id, Inventory.medicine_id == med.id).first()
    if inv:
        inv.current_stock += payload.quantity
    else:
        inv = Inventory(
            facility_id=fac.id,
            medicine_id=med.id,
            current_stock=payload.quantity,
            safety_stock=20,
            reorder_point=40,
            max_stock=max(500, payload.quantity * 2),
            avg_daily_consumption=2.0,
            storage_location=payload.storage_location,
        )
        db.add(inv)

    db.flush()
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="INGEST_BATCH",
        entity_type="MedicineBatch",
        entity_id=batch.id,
        details=f"Ingested {payload.quantity} {med.unit} of {med.name} (Batch {payload.batch_number}) into {fac.code}.",
    )
    db.commit()
    refresh_all_forecasts(db)
    return {
        "batch_id": batch.id,
        "batch_number": batch.batch_number,
        "facility_id": fac.id,
        "medicine_id": med.id,
        "new_current_stock": inv.current_stock,
    }
