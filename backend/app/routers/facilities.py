from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_roles
from app.database import get_db
from app.models import Forecast, HealthcareFacility, Inventory
from app.schemas import FacilityCreate, FacilityOut
from app.services.audit import log_audit
from app.services.cache import cache_invalidate_all
from app.services.expiry import get_expiry_intelligence

router = APIRouter(prefix="/api/facilities", tags=["Facilities"])


@router.get("", response_model=list[FacilityOut])
def list_facilities(search: str | None = None, region: str | None = None, db: Session = Depends(get_db)):
    q = db.query(HealthcareFacility)
    if region and region != "All":
        q = q.filter(HealthcareFacility.region == region)
    facilities = q.order_by(HealthcareFacility.code.asc()).all()

    if search:
        s = search.lower()
        facilities = [
            f for f in facilities
            if s in f.name.lower() or s in f.code.lower() or s in f.region.lower() or s in f.facility_type.lower()
        ]

    inventories = db.query(Inventory).all()
    forecasts = db.query(Forecast).all()
    exp_data = get_expiry_intelligence(db)["items"]

    out = []
    for f in facilities:
        total_units = sum(i.current_stock for i in inventories if i.facility_id == f.id)
        crit = sum(1 for fc in forecasts if fc.facility_id == f.id and fc.risk_level == "Critical")
        near_exp = sum(
            1 for b in exp_data
            if b["facility_id"] == f.id and b["expiry_status"] in ("Expired", "Within 7 Days", "Within 30 Days")
        )
        out.append(
            FacilityOut(
                id=f.id,
                code=f.code,
                name=f.name,
                facility_type=f.facility_type,
                region=f.region,
                address=f.address,
                latitude=f.latitude,
                longitude=f.longitude,
                has_cold_chain=f.has_cold_chain,
                storage_capacity_units=f.storage_capacity_units,
                contact_name=f.contact_name,
                contact_email=f.contact_email,
                status=f.status,
                created_at=f.created_at,
                total_units=total_units,
                critical_count=crit,
                near_expiry_count=near_exp,
            )
        )
    return out


@router.post("", response_model=FacilityOut, status_code=status.HTTP_201_CREATED)
def create_facility(
    payload: FacilityCreate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(require_roles("Admin")),
):
    existing = db.query(HealthcareFacility).filter(HealthcareFacility.code == payload.code).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Facility code '{payload.code}' already exists.")
    fac = HealthcareFacility(**payload.model_dump())
    db.add(fac)
    db.flush()
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="CREATE_FACILITY",
        entity_type="HealthcareFacility",
        entity_id=fac.id,
        details=f"Created facility {fac.code} ({fac.name}).",
    )
    db.commit()
    cache_invalidate_all()
    db.refresh(fac)
    return FacilityOut(**fac.__dict__, total_units=0, critical_count=0, near_expiry_count=0)
