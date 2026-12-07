from datetime import date, timedelta

import numpy as np
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    Alert,
    AuditLog,
    ConsumptionHistory,
    Forecast,
    HealthcareFacility,
    Inventory,
    Medicine,
    MedicineBatch,
    PurchaseOrder,
    RedistributionProposal,
    Supplier,
    TransferRecord,
    User,
)
from app.services.forecasting import refresh_all_forecasts
from app.services.redistribution import generate_redistribution_proposals


def clear_all_data(db: Session) -> None:
    for model in [
        AuditLog,
        TransferRecord,
        RedistributionProposal,
        PurchaseOrder,
        Alert,
        Forecast,
        ConsumptionHistory,
        MedicineBatch,
        Inventory,
        Medicine,
        Supplier,
        User,
        HealthcareFacility,
    ]:
        db.query(model).delete()
    db.commit()


def seed_database(db: Session, force: bool = False) -> None:
    if not force and db.query(HealthcareFacility).count() > 0:
        return

    if force:
        clear_all_data(db)

    today = date.today()
    rng = np.random.default_rng(42)

    # 1. Facilities (5 healthcare facilities with realistic coordinates & capabilities)
    facilities = [
        HealthcareFacility(
            code="FAC-01",
            name="Metro General Hospital",
            facility_type="Tertiary Hospital & Regional Hub",
            region="Metro Central",
            address="100 Medical Center Pkwy, Metro Central",
            latitude=37.7749,
            longitude=-122.4194,
            has_cold_chain=True,
            storage_capacity_units=120000,
            contact_name="Dr. Marcus Chen",
            contact_email="m.chen@metrogeneral.sim",
            status="Active",
        ),
        HealthcareFacility(
            code="FAC-02",
            name="District Community Clinic",
            facility_type="Urban Community Clinic",
            region="Metro East",
            address="450 Oakridge Ave, Metro East",
            latitude=37.8044,
            longitude=-122.2712,
            has_cold_chain=True,
            storage_capacity_units=35000,
            contact_name="Nurse Sarah Jenkins",
            contact_email="s.jenkins@districtclinic.sim",
            status="Active",
        ),
        HealthcareFacility(
            code="FAC-03",
            name="Rural Health Center North",
            facility_type="Rural Primary Center",
            region="North Valley",
            address="88 Pinecrest Rd, North Valley",
            latitude=38.2975,
            longitude=-122.2869,
            has_cold_chain=True,
            storage_capacity_units=20000,
            contact_name="Dr. Priya Patel",
            contact_email="p.patel@ruralnorth.sim",
            status="Active",
        ),
        HealthcareFacility(
            code="FAC-04",
            name="St. Jude Regional Medical",
            facility_type="Regional Hospital",
            region="South Bay",
            address="720 Bayshore Blvd, South Bay",
            latitude=37.3382,
            longitude=-121.8863,
            has_cold_chain=True,
            storage_capacity_units=90000,
            contact_name="Dr. David Alverez",
            contact_email="d.alverez@stjuderegional.sim",
            status="Active",
        ),
        HealthcareFacility(
            code="FAC-05",
            name="Coastal Primary Care",
            facility_type="Outpatient Clinic",
            region="West Coast",
            address="19 Ocean View Dr, Coastal",
            latitude=37.4636,
            longitude=-122.4286,
            has_cold_chain=False,
            storage_capacity_units=18000,
            contact_name="Liam O'Connor",
            contact_email="l.oconnor@coastalcare.sim",
            status="Active",
        ),
    ]
    db.add_all(facilities)
    db.flush()

    # 2. Users (RBAC roles with scrypt-hashed passwords)
    demo_pw = hash_password("MediStock@2026!")
    users = [
        User(
            username="admin",
            full_name="Dr. Elena Vance",
            email="e.vance@medistock.sim",
            password_hash=demo_pw,
            role="Admin",
        ),
        User(
            username="clinic_mgr",
            full_name="Nurse Sarah Jenkins",
            email="s.jenkins@districtclinic.sim",
            password_hash=demo_pw,
            role="FacilityManager",
            facility_id=facilities[1].id,
        ),
        User(
            username="auditor",
            full_name="Alex Rivera",
            email="a.rivera@medistock.sim",
            password_hash=demo_pw,
            role="Viewer",
        ),
    ]
    db.add_all(users)

    # 3. Suppliers (varying lead times including long lead-time scenario)
    suppliers = [
        Supplier(
            name="Apex Generics Pharma",
            code="SUP-APX",
            lead_time_days=5,
            reliability_score=0.96,
            contact_email="orders@apexgenerics.sim",
            phone="+1-800-555-0101",
            region="National",
        ),
        Supplier(
            name="BioCold Therapeutics",
            code="SUP-BCT",
            lead_time_days=18,
            reliability_score=0.91,
            contact_email="coldchain@biocold.sim",
            phone="+1-800-555-0144",
            region="National",
        ),
        Supplier(
            name="MedCore Essential Supplies",
            code="SUP-MED",
            lead_time_days=9,
            reliability_score=0.94,
            contact_email="supply@medcore.sim",
            phone="+1-800-555-0177",
            region="Regional",
        ),
        Supplier(
            name="VitalCare Antibiotics Ltd",
            code="SUP-VCA",
            lead_time_days=12,
            reliability_score=0.89,
            contact_email="dispatch@vitalcare.sim",
            phone="+1-800-555-0199",
            region="International",
        ),
    ]
    db.add_all(suppliers)
    db.flush()

    # 4. 15 Essential Medicines
    med_specs = [
        ("MED-001", "Paracetamol 500mg", "Acetaminophen", "Analgesic", "Tablet", "packs", "Ambient (15-25C)", False, 2.40, suppliers[0].id),
        ("MED-002", "Amoxicillin 500mg", "Amoxicillin Trihydrate", "Antibiotic", "Capsule", "boxes", "Ambient (15-25C)", False, 8.50, suppliers[3].id),
        ("MED-003", "ORS Sachet", "Oral Rehydration Salts", "Electrolyte", "Powder Sachet", "sachets", "Ambient (15-25C)", False, 0.85, suppliers[2].id),
        ("MED-004", "Metformin 500mg", "Metformin Hydrochloride", "Antidiabetic", "Tablet", "bottles", "Ambient (15-25C)", False, 6.20, suppliers[0].id),
        ("MED-005", "Amlodipine 5mg", "Amlodipine Besylate", "Cardiovascular", "Tablet", "bottles", "Ambient (15-25C)", False, 5.10, suppliers[0].id),
        ("MED-006", "Insulin Glargine 100IU", "Insulin Glargine", "Endocrine", "Pre-filled Pen", "pens", "Cold Chain (2-8C)", True, 34.00, suppliers[1].id),
        ("MED-007", "Cefixime 200mg", "Cefixime", "Antibiotic", "Tablet", "boxes", "Ambient (15-25C)", False, 12.80, suppliers[3].id),
        ("MED-008", "Azithromycin 500mg", "Azithromycin", "Antibiotic", "Tablet", "boxes", "Ambient (15-25C)", False, 11.40, suppliers[3].id),
        ("MED-009", "Salbutamol 100mcg", "Albuterol Sulfate", "Respiratory", "MDI Inhaler", "inhalers", "Ambient (15-25C)", False, 9.75, suppliers[2].id),
        ("MED-010", "Iron & Folic Acid", "Ferrous Sulfate + Folic Acid", "Supplement", "Tablet", "bottles", "Ambient (15-25C)", False, 3.30, suppliers[2].id),
        ("MED-011", "Ceftriaxone 1g IV", "Ceftriaxone Sodium", "Antibiotic", "Vial", "vials", "Cold Chain (2-8C)", True, 16.50, suppliers[1].id),
        ("MED-012", "Omeprazole 20mg", "Omeprazole", "Gastrointestinal", "Capsule", "bottles", "Ambient (15-25C)", False, 4.90, suppliers[0].id),
        ("MED-013", "Oxytocin 10IU/mL", "Oxytocin", "Maternal Care", "Ampoule", "ampoules", "Cold Chain (2-8C)", True, 7.60, suppliers[1].id),
        ("MED-014", "Atorvastatin 20mg", "Atorvastatin Calcium", "Cardiovascular", "Tablet", "bottles", "Ambient (15-25C)", False, 7.25, suppliers[0].id),
        ("MED-015", "Epinephrine 1mg/mL", "Adrenaline", "Emergency", "Auto-Injector", "units", "Ambient (15-25C)", False, 42.00, suppliers[2].id),
    ]
    medicines = []
    for sku, name, gen, cat, form, unit, stor, cold, cost, sup_id in med_specs:
        m = Medicine(
            sku=sku,
            name=name,
            generic_name=gen,
            category=cat,
            dosage_form=form,
            unit=unit,
            storage_requirement=stor,
            requires_cold_chain=cold,
            unit_cost=cost,
            is_essential=True,
            supplier_id=sup_id,
        )
        medicines.append(m)
    db.add_all(medicines)
    db.flush()

    # 5. Inventory, Batches, and 90-day Consumption History (72 inventory records >= 60)
    # Explicit scenario overrides: (facility_code, medicine_sku) -> (stock, safety, daily_demand, incoming, expiry_days_list)
    scenario_overrides: dict[tuple[str, str], tuple[int, int, float, int, list[int]]] = {
        # Scenario 1 & Live Simulation: District Community Clinic has 5 units of Amoxicillin 500mg, demand ~2/day (~2.5-4d)
        ("FAC-02", "MED-002"): (5, 25, 2.0, 0, [140]),
        # Scenario 2: Metro General Hospital has surplus Amoxicillin 500mg (140 units, safety 30, demand 3/day)
        ("FAC-01", "MED-002"): (140, 30, 3.0, 0, [210, 320]),
        # Scenario 1 & 4: Rural Health Center North low on Insulin Glargine (long 18d supplier lead time)
        ("FAC-03", "MED-006"): (8, 15, 1.8, 0, [95]),
        ("FAC-01", "MED-006"): (110, 20, 2.2, 0, [160, 280]),
        # Scenario 5: Multiple facilities needing Azithromycin 500mg
        ("FAC-02", "MED-008"): (9, 20, 2.5, 0, [110]),
        ("FAC-03", "MED-008"): (6, 18, 2.0, 0, [105]),
        ("FAC-04", "MED-008"): (150, 25, 2.5, 0, [180, 270]),
        # Scenario 3: Near-expiry & expired batches at St. Jude Regional Medical & Metro General
        ("FAC-04", "MED-001"): (180, 40, 4.0, 0, [5, 24, 240]),     # 5 days & 24 days expiry
        ("FAC-04", "MED-003"): (160, 30, 3.0, 0, [-4, 19, 190]),    # -4 days (already expired!) + 19 days
        ("FAC-01", "MED-007"): (95, 25, 2.2, 0, [6, 52, 220]),      # 6 days & 52 days expiry
        # Scenario 1: Rural Health Center North critical Salbutamol & Epinephrine
        ("FAC-03", "MED-009"): (4, 15, 1.5, 0, [130]),
        ("FAC-01", "MED-009"): (95, 20, 2.0, 0, [240]),
        ("FAC-02", "MED-015"): (3, 10, 0.8, 0, [150]),
        ("FAC-04", "MED-015"): (45, 10, 0.7, 0, [260]),
    }

    batch_counter = 1001
    for fac in facilities:
        for med in medicines:
            # Coastal Primary Care lacks cold-chain storage -> skip cold-chain meds
            if med.requires_cold_chain and not fac.has_cold_chain:
                continue

            key = (fac.code, med.sku)
            if key in scenario_overrides:
                stock, safety, base_demand, incoming, exp_days = scenario_overrides[key]
            else:
                # Realistic facility-size scaling
                scale = 2.4 if "Hospital" in fac.facility_type else 1.0
                base_demand = round(float(rng.uniform(1.2, 4.5) * scale), 1)
                safety = int(max(12, round(base_demand * 7)))
                stock = int(rng.integers(max(safety + 10, 30), max(safety + 140, 180)))
                incoming = int(rng.choice([0, 0, 0, 40, 60]))
                exp_days = [int(rng.integers(45, 120)), int(rng.integers(150, 360))]

            inv = Inventory(
                facility_id=fac.id,
                medicine_id=med.id,
                current_stock=stock,
                safety_stock=safety,
                reorder_point=int(base_demand * 10 + safety),
                max_stock=max(500, stock * 2),
                avg_daily_consumption=base_demand,
                incoming_order_qty=incoming,
                storage_location="Cold Room B2" if med.requires_cold_chain else f"Pharmacy Zone {fac.code[-1]}",
            )
            db.add(inv)

            # Split stock across batches
            remaining = stock
            for idx, d_exp in enumerate(exp_days):
                if idx == len(exp_days) - 1:
                    b_qty = remaining
                else:
                    b_qty = max(1, int(remaining * (0.35 if idx == 0 else 0.5)))
                    remaining -= b_qty
                if b_qty <= 0:
                    continue
                exp_date = today + timedelta(days=d_exp)
                mfg_date = exp_date - timedelta(days=365)
                batch = MedicineBatch(
                    facility_id=fac.id,
                    medicine_id=med.id,
                    batch_number=f"BTH-{med.sku[-3:]}-{batch_counter}",
                    manufacturing_date=mfg_date,
                    expiry_date=exp_date,
                    quantity=b_qty,
                    storage_location="Cold Unit 1" if med.requires_cold_chain else f"Rack {idx + 1}",
                    is_quarantined=False,
                )
                db.add(batch)
                batch_counter += 1

            # Generate 90 days of historical consumption
            for d_back in range(90, 0, -1):
                hist_date = today - timedelta(days=d_back)
                # Slight weekday bump + gentle trend + noise
                weekday_factor = 1.15 if hist_date.weekday() < 5 else 0.75
                trend_factor = 1.0 + (90 - d_back) * 0.0012
                qty = max(0, int(round(rng.poisson(max(0.5, base_demand * weekday_factor * trend_factor)))))
                db.add(
                    ConsumptionHistory(
                        facility_id=fac.id,
                        medicine_id=med.id,
                        date=hist_date,
                        quantity_consumed=qty,
                    )
                )

    db.commit()

    # 6. Run real ML forecasting & generate redistribution proposals
    refresh_all_forecasts(db)
    generate_redistribution_proposals(db, today=today)

    # 7. Seed a couple of existing Purchase Orders
    po1 = PurchaseOrder(
        po_number=f"PO-{today.strftime('%Y%m%d')}-001",
        facility_id=facilities[0].id,
        medicine_id=medicines[0].id,
        supplier_id=suppliers[0].id,
        quantity=200,
        estimated_cost=round(200 * medicines[0].unit_cost, 2),
        status="In Transit",
        priority="Medium",
        expected_delivery_date=today + timedelta(days=3),
        notes="Routine monthly replenishment",
    )
    po2 = PurchaseOrder(
        po_number=f"PO-{today.strftime('%Y%m%d')}-002",
        facility_id=facilities[3].id,
        medicine_id=medicines[10].id,
        supplier_id=suppliers[1].id,
        quantity=60,
        estimated_cost=round(60 * medicines[10].unit_cost, 2),
        status="Ordered",
        priority="High",
        expected_delivery_date=today + timedelta(days=12),
        notes="Cold-chain scheduled order",
    )
    db.add_all([po1, po2])

    # 8. Seed initial Alerts from real forecasts & expiry
    critical_forecasts = db.query(Forecast).filter(Forecast.risk_level.in_(["Critical", "High"])).all()
    fac_map = {f.id: f for f in facilities}
    med_map = {m.id: m for m in medicines}
    for fc in critical_forecasts:
        f_obj = fac_map[fc.facility_id]
        m_obj = med_map[fc.medicine_id]
        db.add(
            Alert(
                facility_id=fc.facility_id,
                medicine_id=fc.medicine_id,
                alert_type="Stockout",
                severity=fc.risk_level,
                title=f"{fc.risk_level} Stockout Risk: {m_obj.name} at {f_obj.code}",
                message=fc.explanation,
                is_resolved=False,
            )
        )

    expired_batches = db.query(MedicineBatch).filter(MedicineBatch.expiry_date < today).all()
    for b in expired_batches:
        f_obj = fac_map[b.facility_id]
        m_obj = med_map[b.medicine_id]
        db.add(
            Alert(
                facility_id=b.facility_id,
                medicine_id=b.medicine_id,
                alert_type="Expiry",
                severity="Critical",
                title=f"Expired Batch Detected: {b.batch_number} ({m_obj.name})",
                message=(
                    f"Batch {b.batch_number} at {f_obj.name} ({b.quantity} {m_obj.unit}) expired on "
                    f"{b.expiry_date.isoformat()}. Quarantine immediately."
                ),
                is_resolved=False,
            )
        )

    db.add(
        AuditLog(
            actor="System Seed Engine",
            actor_role="Admin",
            action="INITIALIZE_SIMULATION",
            entity_type="System",
            entity_id="medistock-v1",
            details="Initialized synthetic healthcare network with 5 facilities, 15 essential medicines, 90-day consumption history, and ML forecasts.",
        )
    )
    db.commit()
