import { HttpStatus, Injectable } from '@nestjs/common';
import { MovementType, Prisma, RecordStatus, UserRole } from '@prisma/client';
import { DomainException } from '../../common/exceptions/domain.exception';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { CreateStockMovementDto } from './dto/create-stock-movement.dto';
import { QueryBalancesDto } from './dto/query-balances.dto';
import { QueryMovementsDto } from './dto/query-movements.dto';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly warehousesService: WarehousesService,
  ) {}

  async getBalances(user: AuthenticatedUser, query: QueryBalancesDto) {
    if (query.warehouseId) {
      await this.warehousesService.assertUserHasWarehouseAccess(user, query.warehouseId);
    }

    if (user.role === UserRole.OPERATOR && user.assignedWarehouseIds.length === 0) {
      return { items: [] };
    }

    const where: Prisma.InventoryBalanceWhereInput = {
      ...(query.warehouseId
        ? { warehouseId: query.warehouseId }
        : user.role === UserRole.OPERATOR
          ? { warehouseId: { in: user.assignedWarehouseIds } }
          : {}),
      ...(query.productId ? { productId: query.productId } : {}),
    };

    const balances = await this.prisma.inventoryBalance.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      include: {
        warehouse: {
          select: { id: true, name: true, code: true, status: true },
        },
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            unit: true,
            minimumStock: true,
            status: true,
            category: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    const mapped = balances
      .map((row) => ({
        balanceId: row.id,
        warehouse: {
          id: row.warehouse.id,
          name: row.warehouse.name,
          code: row.warehouse.code,
        },
        product: {
          id: row.product.id,
          name: row.product.name,
          sku: row.product.sku,
          categoryName: row.product.category.name,
          unit: row.product.unit,
          minimumStock: row.product.minimumStock,
          status: row.product.status,
        },
        quantity: row.quantity,
        isLowStock: row.quantity <= row.product.minimumStock,
        updatedAt: row.updatedAt,
      }))
      .filter((item) => (query.lowStockOnly ? item.isLowStock : true));

    return { items: mapped };
  }

  async recordReceipt(user: AuthenticatedUser, dto: CreateStockMovementDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.warehousesService.assertUserHasWarehouseAccess(user, dto.warehouseId, tx);

      const warehouses = await tx.$queryRaw<Array<{ id: string; name: string; status: RecordStatus }>>`
        SELECT id, name, status
        FROM warehouses
        WHERE id = ${dto.warehouseId}::uuid
        FOR SHARE
      `;
      if (warehouses.length === 0) {
        throw new DomainException(
          'WAREHOUSE_NOT_FOUND',
          'انبار انتخاب‌شده یافت نشد.',
          HttpStatus.NOT_FOUND,
        );
      }

      const products = await tx.$queryRaw<Array<{ id: string; name: string; status: RecordStatus }>>`
        SELECT id, name, status
        FROM products
        WHERE id = ${dto.productId}::uuid
        FOR SHARE
      `;
      if (products.length === 0) {
        throw new DomainException(
          'PRODUCT_NOT_FOUND',
          'کالای انتخاب‌شده یافت نشد.',
          HttpStatus.NOT_FOUND,
        );
      }

      if (
        warehouses[0].status !== RecordStatus.ACTIVE ||
        products[0].status !== RecordStatus.ACTIVE
      ) {
        throw new DomainException(
          'INACTIVE_RESOURCE',
          'امکان ثبت گردش برای انبار غیرفعال یا کالای بایگانی‌شده وجود ندارد.',
          HttpStatus.UNPROCESSABLE_ENTITY,
          {
            warehouseStatus: warehouses[0].status,
            productStatus: products[0].status,
          },
        );
      }

      const upsertRows = await tx.$queryRaw<Array<{ newBalance: number }>>`
        INSERT INTO inventory_balances (id, product_id, warehouse_id, quantity, updated_at)
        VALUES (gen_random_uuid(), ${dto.productId}::uuid, ${dto.warehouseId}::uuid, ${dto.quantity}, NOW())
        ON CONFLICT (product_id, warehouse_id)
        DO UPDATE SET
          quantity = inventory_balances.quantity + EXCLUDED.quantity,
          updated_at = NOW()
        RETURNING quantity AS "newBalance"
      `;

      const currentBalance = Number(upsertRows[0].newBalance);

      const movement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          movementType: MovementType.IN,
          quantity: dto.quantity,
          balanceAfter: currentBalance,
          reason: dto.reason.trim(),
          referenceNo: dto.referenceNo?.trim() || null,
          description: dto.description?.trim() || null,
          createdBy: user.id,
        },
        include: {
          creator: {
            select: { id: true, fullName: true },
          },
        },
      });

      return {
        movement: {
          id: movement.id,
          movementType: movement.movementType,
          warehouseId: movement.warehouseId,
          productId: movement.productId,
          quantity: movement.quantity,
          balanceAfter: movement.balanceAfter,
          reason: movement.reason,
          referenceNo: movement.referenceNo,
          description: movement.description,
          createdBy: movement.creator,
          createdAt: movement.createdAt,
        },
        currentBalance,
      };
    });
  }

  async recordIssue(user: AuthenticatedUser, dto: CreateStockMovementDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.warehousesService.assertUserHasWarehouseAccess(user, dto.warehouseId, tx);

      const warehouses = await tx.$queryRaw<Array<{ id: string; name: string; status: RecordStatus }>>`
        SELECT id, name, status
        FROM warehouses
        WHERE id = ${dto.warehouseId}::uuid
        FOR SHARE
      `;
      if (warehouses.length === 0) {
        throw new DomainException(
          'WAREHOUSE_NOT_FOUND',
          'انبار انتخاب‌شده یافت نشد.',
          HttpStatus.NOT_FOUND,
        );
      }

      const products = await tx.$queryRaw<
        Array<{ id: string; name: string; unit: string; status: RecordStatus }>
      >`
        SELECT id, name, unit, status
        FROM products
        WHERE id = ${dto.productId}::uuid
        FOR SHARE
      `;
      if (products.length === 0) {
        throw new DomainException(
          'PRODUCT_NOT_FOUND',
          'کالای انتخاب‌شده یافت نشد.',
          HttpStatus.NOT_FOUND,
        );
      }

      if (
        warehouses[0].status !== RecordStatus.ACTIVE ||
        products[0].status !== RecordStatus.ACTIVE
      ) {
        throw new DomainException(
          'INACTIVE_RESOURCE',
          'امکان ثبت خروج برای انبار غیرفعال یا کالای بایگانی‌شده وجود ندارد.',
          HttpStatus.UNPROCESSABLE_ENTITY,
          {
            warehouseStatus: warehouses[0].status,
            productStatus: products[0].status,
          },
        );
      }

      const lockedRows = await tx.$queryRaw<Array<{ id: string; quantity: number }>>`
        SELECT id, quantity
        FROM inventory_balances
        WHERE product_id = ${dto.productId}::uuid
          AND warehouse_id = ${dto.warehouseId}::uuid
        FOR UPDATE
      `;

      const availableQuantity = lockedRows.length > 0 ? Number(lockedRows[0].quantity) : 0;

      if (availableQuantity < dto.quantity) {
        throw new DomainException(
          'INSUFFICIENT_STOCK',
          `موجودی کالا در انبار «${warehouses[0].name}» کافی نیست. موجودی قابل دسترس: ${availableQuantity} ${products[0].unit}، مقدار درخواستی: ${dto.quantity} ${products[0].unit}.`,
          HttpStatus.UNPROCESSABLE_ENTITY,
          {
            availableQuantity,
            requestedQuantity: dto.quantity,
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        );
      }

      const updatedRows = await tx.$queryRaw<Array<{ newBalance: number }>>`
        UPDATE inventory_balances
        SET quantity = quantity - ${dto.quantity},
            updated_at = NOW()
        WHERE id = ${lockedRows[0].id}::uuid
        RETURNING quantity AS "newBalance"
      `;

      const currentBalance = Number(updatedRows[0].newBalance);

      const movement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          movementType: MovementType.OUT,
          quantity: dto.quantity,
          balanceAfter: currentBalance,
          reason: dto.reason.trim(),
          referenceNo: dto.referenceNo?.trim() || null,
          description: dto.description?.trim() || null,
          createdBy: user.id,
        },
        include: {
          creator: {
            select: { id: true, fullName: true },
          },
        },
      });

      return {
        movement: {
          id: movement.id,
          movementType: movement.movementType,
          warehouseId: movement.warehouseId,
          productId: movement.productId,
          quantity: movement.quantity,
          balanceAfter: movement.balanceAfter,
          reason: movement.reason,
          referenceNo: movement.referenceNo,
          description: movement.description,
          createdBy: movement.creator,
          createdAt: movement.createdAt,
        },
        currentBalance,
      };
    });
  }

  async getMovements(user: AuthenticatedUser, query: QueryMovementsDto) {
    if (query.warehouseId) {
      await this.warehousesService.assertUserHasWarehouseAccess(user, query.warehouseId);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    if (user.role === UserRole.OPERATOR && user.assignedWarehouseIds.length === 0) {
      return {
        items: [],
        meta: { total: 0, page, limit, totalPages: 1 },
      };
    }

    const where: Prisma.StockMovementWhereInput = {
      ...(query.warehouseId
        ? { warehouseId: query.warehouseId }
        : user.role === UserRole.OPERATOR
          ? { warehouseId: { in: user.assignedWarehouseIds } }
          : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(query.movementType ? { movementType: query.movementType } : {}),
    };

    const skip = (page - 1) * limit;

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.stockMovement.count({ where }),
      this.prisma.stockMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          warehouse: {
            select: { id: true, name: true, code: true },
          },
          product: {
            select: { id: true, name: true, sku: true, unit: true },
          },
          creator: {
            select: { id: true, fullName: true },
          },
        },
      }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        movementType: row.movementType,
        warehouse: row.warehouse,
        product: row.product,
        quantity: row.quantity,
        balanceAfter: row.balanceAfter,
        reason: row.reason,
        referenceNo: row.referenceNo,
        description: row.description,
        createdBy: row.creator,
        createdAt: row.createdAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getTodayMovementsCount(user: AuthenticatedUser, warehouseId?: string): Promise<number> {
    if (warehouseId) {
      await this.warehousesService.assertUserHasWarehouseAccess(user, warehouseId);
    }

    if (user.role === UserRole.OPERATOR && user.assignedWarehouseIds.length === 0) {
      return 0;
    }

    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    return this.prisma.stockMovement.count({
      where: {
        createdAt: { gte: startOfUtcDay },
        ...(warehouseId
          ? { warehouseId }
          : user.role === UserRole.OPERATOR
            ? { warehouseId: { in: user.assignedWarehouseIds } }
            : {}),
      },
    });
  }
}
