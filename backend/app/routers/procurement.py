from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import HealthcareFacility, Inventory, Medicine, PurchaseOrder, Supplier
from app.schemas import ProcurementRecommendationOut, PurchaseOrderCreate, PurchaseOrderOut
from app.services.audit import log_audit
from app.services.forecasting import refresh_all_forecasts
from app.services.procurement import get_procurement_recommendations

router = APIRouter(prefix="/api/procurement", tags=["Procurement"])


@router.get("/recommendations", response_model=list[ProcurementRecommendationOut])
def list_procurement_recommendations(facility_id: int | None = None, db: Session = Depends(get_db)):
    recs = get_procurement_recommendations(db)
    if facility_id is not None:
        recs = [r for r in recs if r["facility_id"] == facility_id]
    return recs


@router.get("/orders", response_model=list[PurchaseOrderOut])
def list_purchase_orders(db: Session = Depends(get_db)):
    orders = db.query(PurchaseOrder).order_by(PurchaseOrder.created_at.desc()).all()
    facs = {f.id: f.name for f in db.query(HealthcareFacility).all()}
    meds = {m.id: m.name for m in db.query(Medicine).all()}
    sups = {s.id: s.name for s in db.query(Supplier).all()}
    return [
        PurchaseOrderOut(
            id=po.id,
            po_number=po.po_number,
            facility_id=po.facility_id,
            facility_name=facs.get(po.facility_id, "Unknown"),
            medicine_id=po.medicine_id,
            medicine_name=meds.get(po.medicine_id, "Unknown"),
            supplier_id=po.supplier_id,
            supplier_name=sups.get(po.supplier_id, "Unknown"),
            quantity=po.quantity,
            estimated_cost=po.estimated_cost,
            status=po.status,
            priority=po.priority,
            expected_delivery_date=po.expected_delivery_date,
            created_at=po.created_at,
            notes=po.notes,
        )
        for po in orders
    ]


@router.post("/orders", response_model=PurchaseOrderOut, status_code=status.HTTP_201_CREATED)
def create_purchase_order(
    payload: PurchaseOrderCreate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin", "FacilityManager")),
):
    if user.role == "FacilityManager" and user.facility_id is not None and payload.facility_id != user.facility_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="FacilityManager can only create purchase orders for their assigned facility.",
        )
    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.facility_id).first()
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not fac or not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facility or medicine not found.")
    sup = db.query(Supplier).filter(Supplier.id == med.supplier_id).first()

    today = date.today()
    count = db.query(PurchaseOrder).count() + 1
    po = PurchaseOrder(
        po_number=f"PO-{today.strftime('%Y%m%d')}-{count:03d}",
        facility_id=fac.id,
        medicine_id=med.id,
        supplier_id=sup.id,
        quantity=payload.quantity,
        estimated_cost=round(payload.quantity * med.unit_cost, 2),
        status="Ordered",
        priority=payload.priority,
        expected_delivery_date=today + timedelta(days=sup.lead_time_days),
        notes=payload.notes,
    )
    db.add(po)

    inv = db.query(Inventory).filter(Inventory.facility_id == fac.id, Inventory.medicine_id == med.id).first()
    if inv:
        inv.incoming_order_qty += payload.quantity

    db.flush()
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="CREATE_PURCHASE_ORDER",
        entity_type="PurchaseOrder",
        entity_id=po.id,
        details=f"Created {po.po_number}: {po.quantity} {med.unit} of {med.name} for {fac.name} (${po.estimated_cost:.2f}).",
    )
    db.commit()
    refresh_all_forecasts(db)
    db.refresh(po)

    return PurchaseOrderOut(
        id=po.id,
        po_number=po.po_number,
        facility_id=po.facility_id,
        facility_name=fac.name,
        medicine_id=po.medicine_id,
        medicine_name=med.name,
        supplier_id=po.supplier_id,
        supplier_name=sup.name,
        quantity=po.quantity,
        estimated_cost=po.estimated_cost,
        status=po.status,
        priority=po.priority,
        expected_delivery_date=po.expected_delivery_date,
        created_at=po.created_at,
        notes=po.notes,
    )
