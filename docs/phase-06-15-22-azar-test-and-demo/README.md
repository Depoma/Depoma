# Phase 6: Integration Testing & Demo Rehearsal

**Work Plan Window:** 15–22 Azar 1405  
**Planned Work:** Test the integration and rehearse the demo  
**Submission Cutoff:** 22 Azar 1405 (23:59 IRST) | **Presentation 2:** 23–24 Azar 1405  
**Status:** ✅ **Completed**  

---

## 1. Overview & Objectives

This phase verifies the working software built in Phases 4 and 5 through automated backend unit, API/DB integration, concurrency race-condition, and browser End-to-End (`Playwright`) test suites, alongside preparing the live demonstration script and evidence report ahead of Presentation 2 (Development Progress Review).

---

## 2. Deliverables & Engineering Tasks

| Task / Deliverable | Implemented Scope & Outputs | Status |
| :--- | :--- | :---: |
| **1. Backend Unit & Integration Tests** | [`inventory-workflow.e2e-spec.ts`](../../backend/test/inventory-workflow.e2e-spec.ts) & [`app.e2e-spec.ts`](../../backend/test/app.e2e-spec.ts) executed via `Jest` + `Supertest` against PostgreSQL 16: `15/15` E2E tests and `17/17` unit tests passed (`401`, `403` role/warehouse/inactive checks, `409`, `400`, `422` rollback, `201` commits). | ✅ **Completed** |
| **2. Concurrency & Race-Condition Tests** | Real parallel `Promise.all` tests in [`inventory-workflow.e2e-spec.ts`](../../backend/test/inventory-workflow.e2e-spec.ts) verifying atomic `UPSERT` Stock In receipts and `SELECT ... FOR UPDATE` Stock Out serialization (`10 - 8` vs `8` -> one `201`, one `422`, final balance `2 >= 0`). | ✅ **Completed** |
| **3. End-to-End User Journey Verification** | [`core-workflow.spec.ts`](../../frontend/e2e/core-workflow.spec.ts) executed with `Playwright` (`Chrome`) against live SPA, API, and DB: `2/2` browser tests passed (Operator full Login $\rightarrow$ Stock Out `422` $\rightarrow$ valid Stock Out `7` $\rightarrow$ Ledger $\rightarrow$ Sign out; Manager read-only enforcement). | ✅ **Completed** |
| **4. Demo Rehearsal & Evidence Preparation** | Complete test evidence summary, seeded demo accounts, and 7-minute live rehearsal walkthrough documented in [`DEMO_REHEARSAL_AND_TEST_REPORT.md`](./DEMO_REHEARSAL_AND_TEST_REPORT.md). | ✅ **Completed** |
| **5. Milestone Release Tag** | Ready to tag `v0.5.0-progress-review` upon committing and pushing the verified Phase 4–6 changes. | ⏳ **Ready to Tag on Commit** |
