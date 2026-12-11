import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MovementType, RecordStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Depoma Auth, Authorization, Ledger & Concurrency (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const runId = Date.now().toString().slice(-6);
  const password = 'E2eTestPass!123';

  let adminId = '';
  let operatorId = '';
  let managerId = '';
  let inactiveUserId = '';

  let adminToken = '';
  let operatorToken = '';
  let managerToken = '';

  let categoryId = '';
  let productId = '';
  let archivedProductId = '';
  let concurrencyProductId = '';
  let warehouseAId = '';
  let warehouseBId = '';
  let inactiveWarehouseId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    const passwordHash = await bcrypt.hash(password, 10);

    const admin = await prisma.user.create({
      data: {
        fullName: 'مدیر تست E2E',
        email: `e2e-admin-${runId}@depoma.local`,
        passwordHash,
        role: UserRole.ADMIN,
        status: RecordStatus.ACTIVE,
      },
    });
    adminId = admin.id;

    const operator = await prisma.user.create({
      data: {
        fullName: 'اپراتور تست E2E',
        email: `e2e-op-${runId}@depoma.local`,
        passwordHash,
        role: UserRole.OPERATOR,
        status: RecordStatus.ACTIVE,
      },
    });
    operatorId = operator.id;

    const manager = await prisma.user.create({
      data: {
        fullName: 'مدیر عملیات تست E2E',
        email: `e2e-mgr-${runId}@depoma.local`,
        passwordHash,
        role: UserRole.MANAGER,
        status: RecordStatus.ACTIVE,
      },
    });
    managerId = manager.id;

    const inactiveUser = await prisma.user.create({
      data: {
        fullName: 'کاربر غیرفعال تست E2E',
        email: `e2e-inactive-${runId}@depoma.local`,
        passwordHash,
        role: UserRole.OPERATOR,
        status: RecordStatus.INACTIVE,
      },
    });
    inactiveUserId = inactiveUser.id;

    const [whA, whB, whInactive] = await Promise.all([
      prisma.warehouse.create({
        data: {
          name: `انبار مجاز تست ${runId}`,
          code: `WH-E2EA-${runId}`,
          status: RecordStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          name: `انبار غیرمجاز تست ${runId}`,
          code: `WH-E2EB-${runId}`,
          status: RecordStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          name: `انبار غیرفعال تست ${runId}`,
          code: `WH-E2EI-${runId}`,
          status: RecordStatus.INACTIVE,
        },
      }),
    ]);
    warehouseAId = whA.id;
    warehouseBId = whB.id;
    inactiveWarehouseId = whInactive.id;

    await prisma.warehouseOperator.create({
      data: {
        warehouseId: warehouseAId,
        userId: operatorId,
        assignedBy: adminId,
      },
    });

    const cat = await prisma.category.create({
      data: { name: `دسته تست ${runId}` },
    });
    categoryId = cat.id;

    const [prod, archProd, concProd] = await Promise.all([
      prisma.product.create({
        data: {
          name: `مودم تست ${runId}`,
          sku: `E2E-SKU-${runId}`,
          categoryId,
          unit: 'عدد',
          minimumStock: 10,
          status: RecordStatus.ACTIVE,
        },
      }),
      prisma.product.create({
        data: {
          name: `کالای بایگانی تست ${runId}`,
          sku: `E2E-ARCH-${runId}`,
          categoryId,
          unit: 'عدد',
          minimumStock: 5,
          status: RecordStatus.ARCHIVED,
        },
      }),
      prisma.product.create({
        data: {
          name: `کالای همزمانی تست ${runId}`,
          sku: `E2E-CONC-${runId}`,
          categoryId,
          unit: 'عدد',
          minimumStock: 2,
          status: RecordStatus.ACTIVE,
        },
      }),
    ]);
    productId = prod.id;
    archivedProductId = archProd.id;
    concurrencyProductId = concProd.id;
  });

  afterAll(async () => {
    if (prisma) {
      const whIds = [warehouseAId, warehouseBId, inactiveWarehouseId].filter(Boolean);
      const prodIds = [productId, archivedProductId, concurrencyProductId].filter(Boolean);
      const usrIds = [adminId, operatorId, managerId, inactiveUserId].filter(Boolean);

      if (whIds.length > 0) {
        await prisma.stockMovement.deleteMany({
          where: { warehouseId: { in: whIds } },
        });
        await prisma.inventoryBalance.deleteMany({
          where: { warehouseId: { in: whIds } },
        });
        await prisma.warehouseOperator.deleteMany({
          where: { warehouseId: { in: whIds } },
        });
      }
      if (prodIds.length > 0) {
        await prisma.product.deleteMany({
          where: { id: { in: prodIds } },
        });
      }
      if (categoryId) {
        await prisma.category.deleteMany({ where: { id: categoryId } });
      }
      if (whIds.length > 0) {
        await prisma.warehouse.deleteMany({
          where: { id: { in: whIds } },
        });
      }
      if (usrIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: usrIds } },
        });
      }
    }
    if (app) {
      await app.close();
    }
  });

  describe('1. Authentication & Live Session Checks', () => {
    it('rejects unauthenticated requests with 401 AUTH_TOKEN_EXPIRED', async () => {
      const res = await request(app.getHttpServer()).get('/api/auth/me').expect(401);
      expect(res.body.errorCode).toBe('AUTH_TOKEN_EXPIRED');
    });

    it('rejects invalid password with 401 AUTH_INVALID_CREDENTIALS', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: `e2e-op-${runId}@depoma.local`, password: 'WrongPassword123' })
        .expect(401);
      expect(res.body.errorCode).toBe('AUTH_INVALID_CREDENTIALS');
    });

    it('rejects INACTIVE account login with 403 ACCOUNT_INACTIVE', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: `e2e-inactive-${runId}@depoma.local`, password })
        .expect(403);
      expect(res.body.errorCode).toBe('ACCOUNT_INACTIVE');
    });

    it('logs in ADMIN, OPERATOR, and MANAGER and verifies /api/auth/me', async () => {
      const [adminRes, opRes, mgrRes] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/auth/login')
          .send({ email: `e2e-admin-${runId}@depoma.local`, password })
          .expect(200),
        request(app.getHttpServer())
          .post('/api/auth/login')
          .send({ email: `e2e-op-${runId}@depoma.local`, password })
          .expect(200),
        request(app.getHttpServer())
          .post('/api/auth/login')
          .send({ email: `e2e-mgr-${runId}@depoma.local`, password })
          .expect(200),
      ]);

      adminToken = adminRes.body.accessToken;
      operatorToken = opRes.body.accessToken;
      managerToken = mgrRes.body.accessToken;

      const meRes = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(200);

      expect(meRes.body.role).toBe(UserRole.OPERATOR);
      expect(meRes.body.assignedWarehouseIds).toEqual([warehouseAId]);
    });
  });

  describe('2. Role & Warehouse Authorization Boundaries', () => {
    it('prevents MANAGER from recording receipts or issues (403 FORBIDDEN_ROLE)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/inventory/issues')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          warehouseId: warehouseAId,
          productId,
          quantity: 1,
          reason: 'تست دسترسی مدیر',
        })
        .expect(403);
      expect(res.body.errorCode).toBe('FORBIDDEN_ROLE');
    });

    it('prevents OPERATOR from creating products or listing users (403 FORBIDDEN_ROLE)', async () => {
      await request(app.getHttpServer())
        .post('/api/products')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          name: 'کالای غیرمجاز',
          sku: `UNAUTH-${runId}`,
          categoryId,
          unit: 'عدد',
          minimumStock: 1,
        })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(403);
    });

    it('scopes GET /api/warehouses for OPERATOR and blocks unassigned warehouse access (403)', async () => {
      const listRes = await request(app.getHttpServer())
        .get('/api/warehouses')
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(200);

      expect(listRes.body.items.map((w: { id: string }) => w.id)).toEqual([warehouseAId]);

      const balRes = await request(app.getHttpServer())
        .get(`/api/inventory/balances?warehouseId=${warehouseBId}`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(403);
      expect(balRes.body.errorCode).toBe('FORBIDDEN_WAREHOUSE_ACCESS');

      const movRes = await request(app.getHttpServer())
        .get(`/api/inventory/movements?warehouseId=${warehouseBId}`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(403);
      expect(movRes.body.errorCode).toBe('FORBIDDEN_WAREHOUSE_ACCESS');

      await request(app.getHttpServer())
        .post('/api/inventory/receipts')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseBId,
          productId,
          quantity: 5,
          reason: 'تست انبار غیرمجاز',
        })
        .expect(403);
    });
  });

  describe('3. Transactional Inventory Ledger & Validation Rules', () => {
    it('rejects duplicate SKU with 409 DUPLICATE_SKU', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'کالای تکراری',
          sku: `e2e-sku-${runId}`,
          categoryId,
          unit: 'عدد',
          minimumStock: 5,
        })
        .expect(409);
      expect(res.body.errorCode).toBe('DUPLICATE_SKU');
    });

    it('rejects quantity <= 0 with 400 VALIDATION_ERROR', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/inventory/issues')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseAId,
          productId,
          quantity: 0,
          reason: 'تست تعداد صفر',
        })
        .expect(400);
      expect(res.body.errorCode).toBe('VALIDATION_ERROR');
    });

    it('rejects movements on ARCHIVED product or INACTIVE warehouse with 422 INACTIVE_RESOURCE', async () => {
      const archRes = await request(app.getHttpServer())
        .post('/api/inventory/receipts')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseAId,
          productId: archivedProductId,
          quantity: 5,
          reason: 'تست کالای بایگانی‌شده',
        })
        .expect(422);
      expect(archRes.body.errorCode).toBe('INACTIVE_RESOURCE');

      const whRes = await request(app.getHttpServer())
        .post('/api/inventory/receipts')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          warehouseId: inactiveWarehouseId,
          productId,
          quantity: 5,
          reason: 'تست انبار غیرفعال',
        })
        .expect(422);
      expect(whRes.body.errorCode).toBe('INACTIVE_RESOURCE');
    });

    it('executes Stock In (+12), rolls back oversell Stock Out (-20 -> 422), and commits valid Stock Out (-5 -> balance 7)', async () => {
      // 1. Receipt +12
      const receiptRes = await request(app.getHttpServer())
        .post('/api/inventory/receipts')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseAId,
          productId,
          quantity: 12,
          reason: 'خرید از تأمین‌کننده',
          referenceNo: `E2E-IN-${runId}`,
        })
        .expect(201);

      expect(receiptRes.body.currentBalance).toBe(12);
      expect(receiptRes.body.movement.movementType).toBe(MovementType.IN);

      // 2. Oversell Issue -20 -> 422 INSUFFICIENT_STOCK
      const failOutRes = await request(app.getHttpServer())
        .post('/api/inventory/issues')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseAId,
          productId,
          quantity: 20,
          reason: 'حواله فروش به مشتری',
          referenceNo: `E2E-FAIL-${runId}`,
        })
        .expect(422);

      expect(failOutRes.body.errorCode).toBe('INSUFFICIENT_STOCK');
      expect(failOutRes.body.details.availableQuantity).toBe(12);

      // Verify balance and ledger remained untouched after rollback
      const balAfterFail = await prisma.inventoryBalance.findUnique({
        where: { productId_warehouseId: { productId, warehouseId: warehouseAId } },
      });
      const movCountAfterFail = await prisma.stockMovement.count({
        where: { productId, warehouseId: warehouseAId },
      });
      expect(balAfterFail?.quantity).toBe(12);
      expect(movCountAfterFail).toBe(1);

      // 3. Valid Issue -5 -> balance 7 (low stock because min = 10)
      const okOutRes = await request(app.getHttpServer())
        .post('/api/inventory/issues')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          warehouseId: warehouseAId,
          productId,
          quantity: 5,
          reason: 'حواله فروش به مشتری',
          referenceNo: `E2E-OUT-${runId}`,
          description: 'تست خروج معتبر',
        })
        .expect(201);

      expect(okOutRes.body.currentBalance).toBe(7);
      expect(okOutRes.body.movement.balanceAfter).toBe(7);

      // Verify low-stock filter & dashboard summary
      const lowStockRes = await request(app.getHttpServer())
        .get(`/api/inventory/balances?warehouseId=${warehouseAId}&lowStockOnly=true`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(200);

      expect(lowStockRes.body.items).toHaveLength(1);
      expect(lowStockRes.body.items[0].quantity).toBe(7);
      expect(lowStockRes.body.items[0].isLowStock).toBe(true);

      const dashRes = await request(app.getHttpServer())
        .get(`/api/dashboard/summary?warehouseId=${warehouseAId}`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(200);
      expect(dashRes.body.lowStockItemsCount).toBe(1);
    });
  });

  describe('4. Concurrency & Race-Condition Protection (PostgreSQL Row Locking)', () => {
    it('handles concurrent first-time Stock In requests safely via atomic UPSERT', async () => {
      const [r1, r2] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/inventory/receipts')
          .set('Authorization', `Bearer ${operatorToken}`)
          .send({
            warehouseId: warehouseAId,
            productId: concurrencyProductId,
            quantity: 4,
            reason: 'ورود همزمان ۱',
          }),
        request(app.getHttpServer())
          .post('/api/inventory/receipts')
          .set('Authorization', `Bearer ${operatorToken}`)
          .send({
            warehouseId: warehouseAId,
            productId: concurrencyProductId,
            quantity: 6,
            reason: 'ورود همزمان ۲',
          }),
      ]);

      expect(r1.status).toBe(201);
      expect(r2.status).toBe(201);

      const balance = await prisma.inventoryBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: concurrencyProductId,
            warehouseId: warehouseAId,
          },
        },
      });
      expect(balance?.quantity).toBe(10);
    });

    it('serializes concurrent Stock Out requests via SELECT ... FOR UPDATE so balance never drops below zero', async () => {
      // Current balance of concurrencyProductId in warehouseAId is 10.
      // Fire two concurrent issues of 8 units each (total 16 > 10).
      const [resA, resB] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/inventory/issues')
          .set('Authorization', `Bearer ${operatorToken}`)
          .send({
            warehouseId: warehouseAId,
            productId: concurrencyProductId,
            quantity: 8,
            reason: 'خروج همزمان الف',
          }),
        request(app.getHttpServer())
          .post('/api/inventory/issues')
          .set('Authorization', `Bearer ${operatorToken}`)
          .send({
            warehouseId: warehouseAId,
            productId: concurrencyProductId,
            quantity: 8,
            reason: 'خروج همزمان ب',
          }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 422]);

      const failedBody = resA.status === 422 ? resA.body : resB.body;
      expect(failedBody.errorCode).toBe('INSUFFICIENT_STOCK');

      const finalBalance = await prisma.inventoryBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: concurrencyProductId,
            warehouseId: warehouseAId,
          },
        },
      });
      expect(finalBalance?.quantity).toBe(2);
    });
  });

  describe('5. Live User Deactivation & Operator Revocation Enforcement', () => {
    it('immediately revokes access when Admin deactivates an authenticated user', async () => {
      await request(app.getHttpServer())
        .patch(`/api/users/${operatorId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: RecordStatus.INACTIVE })
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${operatorToken}`)
        .expect(403);

      expect(res.body.errorCode).toBe('ACCOUNT_INACTIVE');
    });
  });
});
