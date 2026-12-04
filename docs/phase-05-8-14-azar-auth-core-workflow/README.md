# Phase 5: Authentication, Authorization & Core Inventory Workflow

**Work Plan Window:** 8–14 Azar 1405  
**Planned Work:** Implement authentication, authorization, and the core workflow  
**Milestone:** Security Boundaries & Transactional Inventory Ledger  
**Status:** ✅ **Implemented** *(⏳ Live PostgreSQL Integration Test Pending Local DB Server)*  

---

## 1. Overview & Objectives

This phase implements Depoma's security boundaries and transactional core business workflow: JWT authentication with live database status checks, role-based access control (`ADMIN`, `OPERATOR`, `MANAGER`), warehouse-level operator scoping (`warehouse_operators`), concurrency-safe Stock In/Out ledger transactions, and the full Persian RTL frontend workflows aligned with `depoma-html`.

---

## 2. Deliverables & Engineering Tasks

| Task / Deliverable | Implemented Scope & Outputs | Status |
| :--- | :--- | :---: |
| **1. Authentication Service (`AuthModule`)** | [`AuthModule`](../../backend/src/modules/auth/auth.module.ts) (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`) using `bcrypt` password verification and signed JWT tokens. | ✅ **Completed** |
| **2. Live User Status Check & Guard Enforcement** | [`JwtStrategy`](../../backend/src/modules/auth/jwt.strategy.ts) performing live DB lookups (`status === 'ACTIVE'` and fresh `role`), [`JwtAuthGuard`](../../backend/src/common/guards/jwt-auth.guard.ts), [`RolesGuard`](../../backend/src/common/guards/roles.guard.ts), and [`UsersModule`](../../backend/src/modules/users/users.module.ts). | ✅ **Completed** |
| **3. Warehouse-Level Operator Access Control** | [`WarehousesModule`](../../backend/src/modules/warehouses/warehouses.module.ts) with `assertUserHasWarehouseAccess()` enforcing `warehouse_operators` scoping (`403 FORBIDDEN_WAREHOUSE_ACCESS`), plus operator assign/revoke endpoints. | ✅ **Completed** |
| **4. Core Inventory Transaction Engine (`InventoryModule` & `DashboardModule`)** | [`InventoryModule`](../../backend/src/modules/inventory/inventory.module.ts) with atomic `INSERT ... ON CONFLICT DO UPDATE` for `POST /api/inventory/receipts`, in-transaction `FOR SHARE` active-state checks, `SELECT ... FOR UPDATE` pessimistic row locking for `POST /api/inventory/issues` (`422 INSUFFICIENT_STOCK`), immutable ledger reads (`GET /api/inventory/movements`), and [`DashboardModule`](../../backend/src/modules/dashboard/dashboard.module.ts). | ✅ **Completed** |
| **5. Frontend Core Workflow & Role Views** | [`AuthContext`](../../frontend/src/features/auth/AuthContext.tsx), [`LoginPage`](../../frontend/src/features/auth/LoginPage.tsx), role-aware [`AppShell`](../../frontend/src/components/layout/AppShell.tsx), [`DashboardPage`](../../frontend/src/features/dashboard/DashboardPage.tsx), [`InventoryPage`](../../frontend/src/features/inventory/InventoryPage.tsx), [`StockMovementModal`](../../frontend/src/features/inventory/StockMovementModal.tsx), [`MovementsPage`](../../frontend/src/features/inventory/MovementsPage.tsx), [`WarehousesPage`](../../frontend/src/features/warehouses/WarehousesPage.tsx), and [`UsersPage`](../../frontend/src/features/users/UsersPage.tsx). | ✅ **Completed** |
