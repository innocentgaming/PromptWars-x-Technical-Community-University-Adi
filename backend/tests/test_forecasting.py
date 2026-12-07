from datetime import date, timedelta

from app.models import ConsumptionHistory, HealthcareFacility, Inventory, Medicine, Supplier
from app.services.forecasting import compute_forecast_for_item


def _make_entities(current_stock=50, safety_stock=20, avg_daily=2.0, lead_time=7, incoming=0):
    fac = HealthcareFacility(
        id=1, code="FAC-T1", name="Test Clinic", facility_type="Clinic",
        region="Metro", address="123 St", latitude=37.7, longitude=-122.4,
        has_cold_chain=True, storage_capacity_units=10000,
        contact_name="Test", contact_email="t@test.sim", status="Active",
    )
    sup = Supplier(
        id=1, name="Test Sup", code="SUP-T", lead_time_days=lead_time,
        reliability_score=0.95, contact_email="s@test.sim", phone="123", region="US",
    )
    med = Medicine(
        id=1, sku="MED-T1", name="TestMed", generic_name="TestGen",
        category="Antibiotic", dosage_form="Tablet", unit="units",
        storage_requirement="Ambient", requires_cold_chain=False,
        unit_cost=5.0, is_essential=True, supplier_id=1,
    )
    inv = Inventory(
        id=1, facility_id=1, medicine_id=1, current_stock=current_stock,
        safety_stock=safety_stock, reorder_point=30, max_stock=500,
        avg_daily_consumption=avg_daily, incoming_order_qty=incoming,
    )
    return fac, sup, med, inv


def test_ridge_timeseries_forecast_with_sufficient_history():
    fac, sup, med, inv = _make_entities(current_stock=10, safety_stock=15, lead_time=7)
    today = date.today()
    history = [
        ConsumptionHistory(facility_id=1, medicine_id=1, date=today - timedelta(days=i), quantity_consumed=5)
        for i in range(30, 0, -1)
    ]
    res = compute_forecast_for_item(facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=history, today=today)
    assert res["model_used"] == "scikit_learn_ridge_timeseries"
    assert 4.0 <= res["avg_daily_demand"] <= 6.0
    assert res["risk_level"] == "Critical"
    assert res["predicted_days_remaining"] <= 3.0
    assert len(res["series"]) == 28  # 14 actual + 14 predicted


def test_ewma_fallback_with_limited_history():
    fac, sup, med, inv = _make_entities(current_stock=40, safety_stock=10, lead_time=5)
    today = date.today()
    history = [
        ConsumptionHistory(facility_id=1, medicine_id=1, date=today - timedelta(days=i), quantity_consumed=4)
        for i in range(5, 0, -1)
    ]
    res = compute_forecast_for_item(facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=history, today=today)
    assert res["model_used"] == "exponential_smoothing_fallback"
    assert res["avg_daily_demand"] == 4.0
    assert res["predicted_days_remaining"] == 10.0


def test_missing_history_uses_baseline_fallback():
    fac, sup, med, inv = _make_entities(current_stock=30, safety_stock=10, avg_daily=3.0, lead_time=5)
    res = compute_forecast_for_item(facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=[])
    assert res["model_used"] == "baseline_average_fallback"
    assert res["avg_daily_demand"] == 3.0
    assert res["predicted_days_remaining"] == 10.0
    assert res["reorder_point"] == 25  # ceil(3 * 5 + 10)


def test_zero_inventory_edge_case():
    fac, sup, med, inv = _make_entities(current_stock=0, safety_stock=10, avg_daily=2.0)
    res = compute_forecast_for_item(facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=[])
    assert res["predicted_days_remaining"] == 0.0
    assert res["risk_level"] == "Critical"
    assert res["risk_score"] == 99.0


def test_zero_consumption_edge_case():
    fac, sup, med, inv = _make_entities(current_stock=50, safety_stock=10, avg_daily=0.0)
    res = compute_forecast_for_item(facility=fac, medicine=med, supplier=sup, inventory=inv, history_rows=[])
    assert res["predicted_days_remaining"] == 999.0
    assert res["estimated_stockout_date"] is None
    assert res["risk_level"] == "Low"
