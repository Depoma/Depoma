# Phase 4: Code, Database, API Setup & Initial UI Integration

**Work Plan Window:** 27 Aban – 7 Azar 1405  
**Planned Work:** Set up code, database, API, and the first UI-to-API integration  
**Milestone:** Codebase Initialization & First End-to-End Vertical Slice  
**Status:** ✅ **Code & Integration Implemented** *(⏳ DB Migration Execution Pending Local Postgres/Docker)*  

---

## 1. Overview & Objectives

This phase establishes the real Depoma codebase aligned with the Phase 1–3 specifications (`DATABASE_DESIGN.md`, `ARCHITECTURE.md`, `API_SPECIFICATION.md`, and `PROTOTYPE_SPECIFICATION.md`). It configures PostgreSQL 16 via Docker Compose, defines the Depoma Inventory & Ledger Prisma schema and seed data, scaffolds the NestJS Modular Monolith and Persian RTL React SPA (matching the `depoma-html` visual design system), and connects the first vertical slice (`CatalogModule`: Products & Categories).

---

## 2. Deliverables & Engineering Tasks

| Task / Deliverable | Implemented Scope & Outputs | Status |
| :--- | :--- | :---: |
| **1. Development Environment & Docker Setup** | Working [`docker-compose.yml`](../../docker-compose.yml) for PostgreSQL 16, [`.env.example`](../../.env.example), and `backend/` + `frontend/` workspaces. | ✅ **Completed** |
| **2. Database Schema, Migration & Seed** | [`backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma) matching [`DATABASE_DESIGN.md`](../phase-02-16-20-aban-diagrams-erd/DATABASE_DESIGN.md) (`users`, `warehouses`, `warehouse_operators`, `categories`, `products`, `inventory_balances`, `stock_movements`), SQL migration with `CHECK` constraints, and [`backend/prisma/seed.ts`](../../backend/prisma/seed.ts). | ✅ **Completed** |
| **3. NestJS Backend Scaffolding** | Global `/api` prefix, `ValidationPipe`, [`GlobalExceptionFilter`](../../backend/src/common/filters/global-exception.filter.ts), `DomainException`, and `PrismaModule`. | ✅ **Completed** |
| **4. React Frontend Scaffolding** | React 19 + TypeScript + Vite SPA with `Vazirmatn` local fonts, RTL `AppShell`, `Dialog`, `ToastStack`, Jalali formatter (`src/lib/date.ts`), TanStack Query, Zod, and design tokens/styles aligned with `depoma-html`. | ✅ **Completed** |
| **5. First Vertical Slice: Product Catalog** | [`CatalogModule`](../../backend/src/modules/catalog/catalog.module.ts) (`/api/products`, `/api/categories`) integrated with [`ProductsPage`](../../frontend/src/features/catalog/ProductsPage.tsx) and [`CategoriesTab`](../../frontend/src/features/catalog/CategoriesTab.tsx). | ✅ **Completed** |
| **6. Build & Unit Test Verification** | Backend `nest build`, `oxlint --type-aware`, `Jest` unit tests (5/5), and frontend `tsc -b && vite build` + `oxlint` passed with 0 errors and 0 warnings. *(Live DB migration & runtime test still requires a running PostgreSQL instance)* | ✅ **Completed** |
