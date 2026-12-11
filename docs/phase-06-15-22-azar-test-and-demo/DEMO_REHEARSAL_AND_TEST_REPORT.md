# Phase 6: Integration Test Evidence & Demo Rehearsal Script

**Product Name:** Depoma — Inventory & Stock Ledger Management System  
**Milestone:** Development Progress Review (`v0.5.0-progress-review`)  
**Work Plan Window:** 15–22 Azar 1405  

---

## 1. Automated Verification Summary

All three testing layers defined in [`DEVELOPMENT_GUIDELINES.md`](../phase-03-21-24-aban-prototype-api-hosting/DEVELOPMENT_GUIDELINES.md) were executed against the codebase and live PostgreSQL 16 container (`depoma-postgres`):

| Test Tier | Tooling | Scope Verified | Result |
| :--- | :--- | :--- | :---: |
| **Backend Unit Tests** | `Jest` (`npm test`) | `AppController`, `RolesGuard`, `AuthService` & `JwtStrategy` live status check, `CatalogService` validation & pagination, `InventoryService` receipt/issue & warehouse access | **5 / 5 suites passed** (`17 / 17` tests) |
| **Backend API, DB & Concurrency Integration** | `Jest` + `Supertest` (`npm run test:e2e`) | Real HTTP pipeline + PostgreSQL 16 ACID transactions: `401` invalid/missing JWT, `403 ACCOUNT_INACTIVE`, live user deactivation revocation, `403 FORBIDDEN_ROLE`, `403 FORBIDDEN_WAREHOUSE_ACCESS`, `409 DUPLICATE_SKU`, `400 VALIDATION_ERROR`, `422 INACTIVE_RESOURCE`, `422 INSUFFICIENT_STOCK` rollback, `201` Stock In/Out ledger entries, concurrent `UPSERT` receipts, and concurrent `SELECT ... FOR UPDATE` Stock Out race serialization | **2 / 2 suites passed** (`15 / 15` tests) |
| **Frontend Build & Static Analysis** | `tsc -b`, `vite build`, `oxlint` | TypeScript strict compilation, production bundle generation, zero lint warnings/errors (`backend`: 56 files, `frontend`: 26+ files) | **Passed (0 errors, 0 warnings)** |
| **Browser End-to-End (E2E)** | `Playwright` (`Chrome`) against live NestJS + Vite + PostgreSQL | 1) Operator sign-in (`operator@depoma.ir`) -> Dashboard -> Tehran Warehouse inventory -> Stock Out oversell (`20 > 12`) showing `HTTP 422 · INSUFFICIENT_STOCK` with preserved inputs -> Valid Stock Out (`5` -> balance `7`, Low-Stock badge) -> Immutable ledger verification -> Stock restore -> Sign out.<br>2) Manager sign-in (`manager@depoma.ir`) verifying strict read-only UI (no Stock In/Out or Users controls). | **2 / 2 tests passed** |

---

## 2. Live Demo Environment Startup & Reset Commands

Before starting the live demonstration, ensure Docker Desktop is running and execute:

```bash
# 1. Start PostgreSQL 16 container
docker compose up -d

# 2. Apply migrations and seed deterministic demo records
cd backend
npm run prisma:deploy
npm run prisma:seed
npm run start:dev
```

In a second terminal:

```bash
cd frontend
npm run dev
```

Application URLs:
* **Frontend (Persian RTL SPA):** `http://localhost:5173`
* **Backend Health Check:** `http://localhost:3000/api/health`

---

## 3. Seeded Demo Accounts

All seeded accounts share the local development password configured in `backend/.env` (`Depoma@1234` by default):

| Role | Full Name | Email | Assigned Warehouses / Scope |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | مریم احمدی | `admin@depoma.ir` | Full organization access (Catalog, Warehouses, Operator Assignment, Users, Inventory) |
| **`OPERATOR`** | علی رضایی | `operator@depoma.ir` | Scoped exclusively to `انبار مرکزی تهران (WH-THR-01)` and `انبار شعبه کرج (WH-KRJ-02)` |
| **`OPERATOR`** | سارا محمدی | `s.mohammadi@depoma.ir` | Scoped exclusively to `انبار مرکزی تهران (WH-THR-01)` |
| **`MANAGER`** | رضا کریمی | `manager@depoma.ir` | Organization-wide read-only supervisory access (no create/edit/stock mutations) |
| **`OPERATOR` (`INACTIVE`)** | نازنین حسینی | `n.hosseini@depoma.ir` | Account deactivated — login rejected with `403 ACCOUNT_INACTIVE` |

---

## 4. 7-Minute Demo Rehearsal Script (Presentation 2)

1. **Minute 0:00–1:00 — Authentication & Role Awareness:**
   - Open `http://localhost:5173` (Persian RTL Login screen).
   - Attempt sign-in with `n.hosseini@depoma.ir` (or wrong password) to demonstrate localized server error handling (`403` / `401`).
   - Sign in as `operator@depoma.ir` (`علی رضایی`) and highlight that `مدیریت کاربران` is hidden in the sidebar and assigned warehouses are loaded live from the database.
2. **Minute 1:00–2:30 — Dashboard & Scoped Inventory Inspection:**
   - Review the 4 KPI summary cards (Active Products, Accessible Warehouses, Low-Stock Alerts, Today's Movements) and recent ledger feed.
   - Navigate to `موجودی و عملیات انبار` and select `انبار مرکزی تهران (WH-THR-01)`. Show `مودم روتر فیبر نوری هواوی HG8245H (NET-HW-8245)` at **`۱۲ عدد`** (`عادی`).
3. **Minute 2:30–4:30 — Core Stock Out Workflow & Insufficient Stock Prevention (`422`):**
   - Click `خروج` on the Huawei modem row.
   - Enter quantity **`20`** (`> 12`), add reference `OUT-405-309`, and submit.
   - Show the persistent `HTTP 422 · INSUFFICIENT_STOCK` alert banner, red field error (`موجودی قابل دسترس ۱۲ عدد است`), and untouched `12` balance.
   - Correct the quantity to **`5`** and submit -> highlight the green confirmation banner, updated balance **`۷ عدد`**, and automatic transition to **`کمبود موجودی`** badge (since `7 <= 10`).
4. **Minute 4:30–5:30 — Immutable Audit Ledger (`Stock_Movements`):**
   - Click `مشاهده در تاریخچه گردش` to inspect the newly created `OUT` record (`-۵ عدد`, `balanceAfter: ۷ عدد`, operator attribution, and Jalali timestamp). Click the row to show the read-only detail dialog (zero edit/delete controls).
5. **Minute 5:30–7:00 — Read-Only Manager & Automated Concurrency Proof:**
   - Sign out and sign in as `manager@depoma.ir` (`رضا کریمی`) to show organization-wide visibility with zero Stock In/Out or Admin mutation controls.
   - Briefly show the automated `backend/test/inventory-workflow.e2e-spec.ts` run proving `SELECT ... FOR UPDATE` serialization under concurrent requests and `403 FORBIDDEN_WAREHOUSE_ACCESS` server guards.
