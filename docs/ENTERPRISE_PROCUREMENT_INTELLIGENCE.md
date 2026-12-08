# MediStock AI 2.0 — Enterprise Procurement Intelligence (`ENTERPRISE_PROCUREMENT_INTELLIGENCE.md`)

- **Implemented & Tested:** Forecast-driven reorder recommendations accounting for current stock, incoming purchase orders, pending redistributions (`M4` mutant killed, `test_procurement_avoids_double_ordering`, `test_procurement_double_order_reduction_exact_math`), supplier lead times, and priority classification; human-approved PO creation separated from recommendations (`test_redistribution_reject_procurement_orders_and_decision_ai_branches`).
- **Simulated:** Supplier catalog and lead times (`seed.py`).
- **Planned:** Real ERP/vendor EDI webhook acknowledgements.
