# MediStock AI — Application Reliability & Failure Recovery

- **Resilience Controls:** 20s `AbortController` frontend request timeout + `ErrorBoundary` (`client.ts`, `ErrorBoundary.tsx`), Redis outage in-memory fallback (`cache.py`, `rate_limit.py`), Gemini outage deterministic fallback (`llm.py`), 5-agent exception isolation (`agents.py`), atomic approval lock + rollback (`redistribution.py`), and `/api/ready` DB health probe (`503` -> `200`).
- **Mutation & Invariant Verification:** `49/49` backend tests + `19/19` frontend tests (including `ErrorBoundary` recovery test) + `M1`/`M2` safety-guard mutation kills.
