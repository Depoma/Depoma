import { HttpStatus } from '@nestjs/common';
import { MovementType, RecordStatus, UserRole } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { InventoryService } from './inventory.service';

describe('InventoryService & Warehouse Access Control', () => {
  const operatorUser: AuthenticatedUser = {
    id: 'op-1',
    fullName: 'علی رضایی',
    email: 'operator@depoma.ir',
    role: UserRole.OPERATOR,
    status: RecordStatus.ACTIVE,
    assignedWarehouseIds: ['wh-1'],
    assignedWarehouses: [
      { id: 'wh-1', name: 'انبار مرکزی تهران', code: 'WH-THR-01', status: RecordStatus.ACTIVE },
    ],
  };

  let txMock: {
    $queryRaw: jest.Mock;
    stockMovement: { create: jest.Mock };
    warehouseOperator: { findUnique: jest.Mock };
  };
  let prismaMock: {
    $transaction: jest.Mock;
    warehouseOperator: { findUnique: jest.Mock };
    inventoryBalance: { findMany: jest.Mock };
    stockMovement: { count: jest.Mock; findMany: jest.Mock };
  };
  let warehousesService: WarehousesService;
  let inventoryService: InventoryService;

  beforeEach(() => {
    txMock = {
      $queryRaw: jest.fn(),
      stockMovement: { create: jest.fn() },
      warehouseOperator: { findUnique: jest.fn() },
    };
    prismaMock = {
      $transaction: jest.fn((cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
      warehouseOperator: { findUnique: jest.fn() },
      inventoryBalance: { findMany: jest.fn() },
      stockMovement: { count: jest.fn(), findMany: jest.fn() },
    };

    warehousesService = new WarehousesService(
      prismaMock as unknown as PrismaService,
      { findUserBasicById: jest.fn() } as never,
    );
    inventoryService = new InventoryService(
      prismaMock as unknown as PrismaService,
      warehousesService,
    );
  });

  it('blocks OPERATOR access to unassigned warehouse with 403 FORBIDDEN_WAREHOUSE_ACCESS', async () => {
    prismaMock.warehouseOperator.findUnique.mockResolvedValueOnce(null);

    await expect(
      inventoryService.getBalances(operatorUser, { warehouseId: 'wh-unassigned' }),
    ).rejects.toMatchObject({
      errorCode: 'FORBIDDEN_WAREHOUSE_ACCESS',
      status: HttpStatus.FORBIDDEN,
    });
  });

  it('records Stock In atomically using UPSERT and appends IN ledger row', async () => {
    txMock.warehouseOperator.findUnique.mockResolvedValueOnce({ id: 'assign-1' });
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'wh-1', name: 'انبار مرکزی تهران', status: RecordStatus.ACTIVE }])
      .mockResolvedValueOnce([{ id: 'prod-1', name: 'مودم هواوی', status: RecordStatus.ACTIVE }])
      .mockResolvedValueOnce([{ newBalance: 62 }]);

    txMock.stockMovement.create.mockResolvedValueOnce({
      id: 'mov-1',
      movementType: MovementType.IN,
      warehouseId: 'wh-1',
      productId: 'prod-1',
      quantity: 50,
      balanceAfter: 62,
      reason: 'خرید از تأمین‌کننده',
      referenceNo: 'FACTOR-405-112',
      description: null,
      createdAt: new Date('2026-11-08T18:25:00.000Z'),
      creator: { id: 'op-1', fullName: 'علی رضایی' },
    });

    const result = await inventoryService.recordReceipt(operatorUser, {
      warehouseId: 'wh-1',
      productId: 'prod-1',
      quantity: 50,
      reason: 'خرید از تأمین‌کننده',
      referenceNo: 'FACTOR-405-112',
    });

    expect(result.currentBalance).toBe(62);
    expect(result.movement.movementType).toBe(MovementType.IN);
    expect(txMock.stockMovement.create).toHaveBeenCalledTimes(1);
  });

  it('rejects Stock Out exceeding balance with 422 INSUFFICIENT_STOCK and creates no movement', async () => {
    txMock.warehouseOperator.findUnique.mockResolvedValueOnce({ id: 'assign-1' });
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'wh-1', name: 'انبار مرکزی تهران', status: RecordStatus.ACTIVE }])
      .mockResolvedValueOnce([
        { id: 'prod-1', name: 'مودم هواوی', unit: 'عدد', status: RecordStatus.ACTIVE },
      ])
      .mockResolvedValueOnce([{ id: 'bal-1', quantity: 12 }]);

    await expect(
      inventoryService.recordIssue(operatorUser, {
        warehouseId: 'wh-1',
        productId: 'prod-1',
        quantity: 20,
        reason: 'حواله فروش به مشتری',
      }),
    ).rejects.toMatchObject({
      errorCode: 'INSUFFICIENT_STOCK',
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      details: {
        availableQuantity: 12,
        requestedQuantity: 20,
      },
    });

    expect(txMock.stockMovement.create).not.toHaveBeenCalled();
  });

  it('records valid Stock Out using FOR UPDATE lock and appends OUT ledger row', async () => {
    txMock.warehouseOperator.findUnique.mockResolvedValueOnce({ id: 'assign-1' });
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'wh-1', name: 'انبار مرکزی تهران', status: RecordStatus.ACTIVE }])
      .mockResolvedValueOnce([
        { id: 'prod-1', name: 'مودم هواوی', unit: 'عدد', status: RecordStatus.ACTIVE },
      ])
      .mockResolvedValueOnce([{ id: 'bal-1', quantity: 12 }])
      .mockResolvedValueOnce([{ newBalance: 7 }]);

    txMock.stockMovement.create.mockResolvedValueOnce({
      id: 'mov-2',
      movementType: MovementType.OUT,
      warehouseId: 'wh-1',
      productId: 'prod-1',
      quantity: 5,
      balanceAfter: 7,
      reason: 'حواله فروش به مشتری',
      referenceNo: 'OUT-405-309',
      description: 'ارسال برای سفارش شماره ۳۰۹',
      createdAt: new Date('2026-11-08T18:30:00.000Z'),
      creator: { id: 'op-1', fullName: 'علی رضایی' },
    });

    const result = await inventoryService.recordIssue(operatorUser, {
      warehouseId: 'wh-1',
      productId: 'prod-1',
      quantity: 5,
      reason: 'حواله فروش به مشتری',
      referenceNo: 'OUT-405-309',
      description: 'ارسال برای سفارش شماره ۳۰۹',
    });

    expect(result.currentBalance).toBe(7);
    expect(result.movement.balanceAfter).toBe(7);
    expect(result.movement.movementType).toBe(MovementType.OUT);
  });

  it('rejects movement on ARCHIVED product with 422 INACTIVE_RESOURCE', async () => {
    txMock.warehouseOperator.findUnique.mockResolvedValueOnce({ id: 'assign-1' });
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'wh-1', name: 'انبار مرکزی تهران', status: RecordStatus.ACTIVE }])
      .mockResolvedValueOnce([
        { id: 'prod-archived', name: 'پچ‌پنل قدیمی', unit: 'عدد', status: RecordStatus.ARCHIVED },
      ]);

    await expect(
      inventoryService.recordIssue(operatorUser, {
        warehouseId: 'wh-1',
        productId: 'prod-archived',
        quantity: 1,
        reason: 'مصرف داخلی / پروژه',
      }),
    ).rejects.toMatchObject({
      errorCode: 'INACTIVE_RESOURCE',
      status: HttpStatus.UNPROCESSABLE_ENTITY,
    });
  });
});
