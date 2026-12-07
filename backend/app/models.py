from datetime import UTC, date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(UTC)


class HealthcareFacility(Base):
    __tablename__ = "healthcare_facilities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    facility_type: Mapped[str] = mapped_column(String(64), nullable=False)  # Hospital, Clinic, Regional Hub, Rural Center
    region: Mapped[str] = mapped_column(String(64), nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    has_cold_chain: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    storage_capacity_units: Mapped[int] = mapped_column(Integer, default=50000, nullable=False)
    contact_name: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(150), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="Active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    inventories: Mapped[list["Inventory"]] = relationship(back_populates="facility", cascade="all, delete-orphan")
    batches: Mapped[list["MedicineBatch"]] = relationship(back_populates="facility", cascade="all, delete-orphan")


class Supplier(Base):
    __tablename__ = "suppliers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False, default=7)
    reliability_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.95)
    contact_email: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    region: Mapped[str] = mapped_column(String(64), nullable=False)

    medicines: Mapped[list["Medicine"]] = relationship(back_populates="supplier")


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    sku: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    generic_name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    dosage_form: Mapped[str] = mapped_column(String(64), nullable=False)
    unit: Mapped[str] = mapped_column(String(32), nullable=False, default="units")
    storage_requirement: Mapped[str] = mapped_column(String(64), nullable=False, default="Ambient (15-25C)")
    requires_cold_chain: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    unit_cost: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    is_essential: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"), nullable=False)

    supplier: Mapped["Supplier"] = relationship(back_populates="medicines")
    inventories: Mapped[list["Inventory"]] = relationship(back_populates="medicine", cascade="all, delete-orphan")
    batches: Mapped[list["MedicineBatch"]] = relationship(back_populates="medicine", cascade="all, delete-orphan")


class Inventory(Base):
    __tablename__ = "inventories"
    __table_args__ = (
        UniqueConstraint("facility_id", "medicine_id", name="uq_facility_medicine"),
        Index("ix_inventory_facility_medicine", "facility_id", "medicine_id"),
        CheckConstraint("current_stock >= 0", name="ck_inventory_stock_nonneg"),
        CheckConstraint("safety_stock >= 0", name="ck_inventory_safety_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    current_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    safety_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    reorder_point: Mapped[int] = mapped_column(Integer, nullable=False, default=40)
    max_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    avg_daily_consumption: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    incoming_order_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    storage_location: Mapped[str] = mapped_column(String(80), nullable=False, default="Main Pharmacy")
    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    facility: Mapped["HealthcareFacility"] = relationship(back_populates="inventories")
    medicine: Mapped["Medicine"] = relationship(back_populates="inventories")


class MedicineBatch(Base):
    __tablename__ = "medicine_batches"
    __table_args__ = (
        Index("ix_batch_facility_medicine_expiry", "facility_id", "medicine_id", "expiry_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    manufacturing_date: Mapped[date] = mapped_column(Date, nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    storage_location: Mapped[str] = mapped_column(String(80), nullable=False, default="Shelf A1")
    is_quarantined: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    facility: Mapped["HealthcareFacility"] = relationship(back_populates="batches")
    medicine: Mapped["Medicine"] = relationship(back_populates="batches")


class ConsumptionHistory(Base):
    __tablename__ = "consumption_history"
    __table_args__ = (
        Index("ix_consumption_fac_med_date", "facility_id", "medicine_id", "date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    quantity_consumed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    __table_args__ = (CheckConstraint("quantity > 0", name="ck_po_qty_pos"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    po_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"), nullable=False)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_cost: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Ordered")  # Draft, Ordered, In Transit, Received, Cancelled
    priority: Mapped[str] = mapped_column(String(24), nullable=False, default="Medium")
    expected_delivery_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class RedistributionProposal(Base):
    __tablename__ = "redistribution_proposals"
    __table_args__ = (CheckConstraint("quantity > 0", name="ck_prop_qty_pos"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    proposal_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    source_facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=False)
    destination_facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"), nullable=False)
    batch_id: Mapped[int] = mapped_column(ForeignKey("medicine_batches.id"), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(64), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_transit_hours: Mapped[float] = mapped_column(Float, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    risk_reduction_summary: Mapped[str] = mapped_column(String(255), nullable=False)
    estimated_savings: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    approval_status: Mapped[str] = mapped_column(String(24), nullable=False, default="Pending", index=True)  # Pending, Approved, Rejected
    approved_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class TransferRecord(Base):
    __tablename__ = "transfer_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    proposal_id: Mapped[int] = mapped_column(ForeignKey("redistribution_proposals.id"), nullable=False)
    source_facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=False)
    destination_facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(64), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    executed_by: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Completed")
    executed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int | None] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=True)
    medicine_id: Mapped[int | None] = mapped_column(ForeignKey("medicines.id"), nullable=True)
    alert_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)  # Stockout, Expiry, Redistribution, Procurement
    severity: Mapped[str] = mapped_column(String(24), nullable=False, index=True)  # Critical, High, Medium, Low
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Forecast(Base):
    __tablename__ = "forecasts"
    __table_args__ = (
        UniqueConstraint("facility_id", "medicine_id", name="uq_forecast_fac_med"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("healthcare_facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    avg_daily_demand: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_days_remaining: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_stockout_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    reorder_point: Mapped[int] = mapped_column(Integer, nullable=False)
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    recommended_replenishment_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    model_used: Mapped[str] = mapped_column(String(64), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="Viewer")  # Admin, FacilityManager, Viewer
    facility_id: Mapped[int | None] = mapped_column(ForeignKey("healthcare_facilities.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    actor: Mapped[str] = mapped_column(String(120), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
