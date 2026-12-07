# MediStock AI — Concurrency Report

## Concurrent Read Load (`TestClient` + `ThreadPoolExecutor(max_workers=8)`)
- **16 concurrent `GET /api/dashboard` requests:** `16/16` returned `200 OK` (`CONCURRENT_16_OK: True`).

## Concurrent Conflicting Transfer Approvals (`test_concurrent_duplicate_approvals_only_one_succeeds`)
- **Scenario:** 4 concurrent threads (`ThreadPoolExecutor(max_workers=4)`) simultaneously post `POST /api/redistribution/proposals/{id}/approve` on the same `Pending` proposal.
- **Expected & Actual Result:** Exactly **1** request succeeded (`200 OK`) and **3** were rejected (`400 Bad Request` — already approved), preserving exact source/destination inventory balances.
