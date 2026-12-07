from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class FacilityBase(BaseModel):
    code: str
    name: str
    facility_type: str
    region: str
    address: str
    latitude: float
    longitude: float
    has_cold_chain: bool = True
    storage_capacity_units: int = Field(default=50000, gt=0)
    contact_name: str
    contact_email: str
    status: str = "Active"


class FacilityCreate(FacilityBase):
    pass


class FacilityOut(FacilityBase):
    id: int
    created_at: datetime
    total_units: int = 0
    critical_count: int = 0
    near_expiry_count: int = 0
    model_config = ConfigDict(from_attributes=True)


class MedicineOut(BaseModel):
    id: int
    sku: str
    name: str
    generic_name: str
    category: str
    dosage_form: str
    unit: str
    storage_requirement: str
    requires_cold_chain: bool
    unit_cost: float
    is_essential: bool
    supplier_id: int
    supplier_name: str | None = None
    supplier_lead_time_days: int | None = None
    model_config = ConfigDict(from_attributes=True)


class InventoryUpdate(BaseModel):
    current_stock: int = Field(ge=0)
    safety_stock: int | None = Field(default=None, ge=0)
    incoming_order_qty: int | None = Field(default=None, ge=0)
    storage_location: str | None = None


class InventoryOut(BaseModel):
    id: int
    facility_id: int
    facility_name: str
    facility_code: str
    medicine_id: int
    medicine_name: str
    medicine_sku: str
    category: str
    unit: str
    requires_cold_chain: bool
    current_stock: int
    safety_stock: int
    reorder_point: int
    max_stock: int
    avg_daily_consumption: float
    incoming_order_qty: int
    storage_location: str
    last_updated: datetime
    days_remaining: float | None = None
    risk_level: str | None = None


class BatchOut(BaseModel):
    id: int
    facility_id: int
    facility_name: str
    medicine_id: int
    medicine_name: str
    medicine_sku: str
    batch_number: str
    manufacturing_date: date
    expiry_date: date
    days_to_expiry: int
    quantity: int
    storage_location: str
    is_quarantined: bool
    expiry_status: str  # Expired, Within 7 Days, Within 30 Days, Within 60 Days, Healthy
    expected_consumption_before_expiry: float
    at_risk_quantity: int
    recommended_action: str


class ForecastSeriesPoint(BaseModel):
    date: str
    actual: float | None = None
    predicted: float | None = None
    lower_bound: float | None = None
    upper_bound: float | None = None
    projected_stock: float | None = None


class ModelBenchmarkOut(BaseModel):
    model: str
    mae: float
    rmse: float
    wape: float = 0.0


class ForecastOut(BaseModel):
    id: int | None = None
    facility_id: int
    facility_name: str
    medicine_id: int
    medicine_name: str
    medicine_sku: str
    current_stock: int
    safety_stock: int
    incoming_order_qty: int
    supplier_lead_time_days: int
    avg_daily_demand: float
    predicted_days_remaining: float
    days_remaining_low: float | None = None
    days_remaining_high: float | None = None
    estimated_stockout_date: date | None
    reorder_point: int
    risk_score: float
    risk_level: str
    recommended_replenishment_qty: int
    model_used: str
    best_benchmark_model: str | None = None
    model_benchmarks: list[ModelBenchmarkOut] = []
    explanation: str
    recommended_action: str
    series: list[ForecastSeriesPoint] = []


class RedistributionProposalOut(BaseModel):
    id: int
    proposal_code: str
    source_facility_id: int
    source_facility_name: str
    destination_facility_id: int
    destination_facility_name: str
    medicine_id: int
    medicine_name: str
    medicine_sku: str
    batch_id: int
    batch_number: str
    batch_expiry_date: date | None = None
    quantity: int
    distance_km: float
    estimated_transit_hours: float
    reason: str
    risk_reduction_summary: str
    estimated_savings: float
    approval_status: str
    approved_by: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    source_before_stock: int | None = None
    source_after_stock: int | None = None
    dest_before_stock: int | None = None
    dest_after_stock: int | None = None


class RedistributionActionRequest(BaseModel):
    notes: str | None = None


class PurchaseOrderCreate(BaseModel):
    facility_id: int
    medicine_id: int
    quantity: int = Field(gt=0)
    priority: str = "High"
    notes: str | None = None


class PurchaseOrderOut(BaseModel):
    id: int
    po_number: str
    facility_id: int
    facility_name: str
    medicine_id: int
    medicine_name: str
    supplier_id: int
    supplier_name: str
    quantity: int
    estimated_cost: float
    status: str
    priority: str
    expected_delivery_date: date
    created_at: datetime
    notes: str | None = None


class ProcurementRecommendationOut(BaseModel):
    facility_id: int
    facility_name: str
    medicine_id: int
    medicine_name: str
    medicine_sku: str
    current_stock: int
    incoming_order_qty: int
    pending_redistribution_qty: int
    avg_daily_demand: float
    predicted_days_remaining: float
    supplier_id: int
    supplier_name: str
    supplier_lead_time_days: int
    recommended_purchase_qty: int
    suggested_reorder_date: date
    estimated_cost: float
    priority: str
    justification: str
    avoided_double_order_units: int


class AlertOut(BaseModel):
    id: int
    facility_id: int | None
    facility_name: str | None = None
    medicine_id: int | None
    medicine_name: str | None = None
    alert_type: str
    severity: str
    title: str
    message: str
    is_resolved: bool
    created_at: datetime
    resolved_at: datetime | None


class AIAskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)


class AIAskResponse(BaseModel):
    question: str
    answer: str
    supporting_facts: list[str]
    recommended_actions: list[str]
    engine: str = "Deterministic Healthcare Supply Intelligence Engine"


class SettingsUpdate(BaseModel):
    critical_days_threshold: int = Field(ge=1, le=30)
    high_days_threshold: int = Field(ge=2, le=60)
    medium_days_threshold: int = Field(ge=5, le=90)
    min_shelf_life_after_transit_days: int = Field(ge=1, le=90)
