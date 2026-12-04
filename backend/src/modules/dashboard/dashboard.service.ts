import { Injectable } from '@nestjs/common';
import { RecordStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CatalogService } from '../catalog/catalog.service';
import { InventoryService } from '../inventory/inventory.service';
import { WarehousesService } from '../warehouses/warehouses.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly catalogService: CatalogService,
    private readonly warehousesService: WarehousesService,
    private readonly inventoryService: InventoryService,
  ) {}

  async getSummary(user: AuthenticatedUser, warehouseId?: string) {
    const [
      activeProducts,
      accessibleWarehouses,
      lowStockBalances,
      recentMovementsPage,
      todayMovementsCount,
    ] = await Promise.all([
      this.catalogService.listProducts({ status: RecordStatus.ACTIVE, page: 1, limit: 1 }),
      this.warehousesService.listWarehouses(user, { status: RecordStatus.ACTIVE }),
      this.inventoryService.getBalances(user, { warehouseId, lowStockOnly: true }),
      this.inventoryService.getMovements(user, { warehouseId, page: 1, limit: 10 }),
      this.inventoryService.getTodayMovementsCount(user, warehouseId),
    ]);

    return {
      totalActiveProducts: activeProducts.meta.total,
      totalAccessibleWarehouses: accessibleWarehouses.items.length,
      lowStockItemsCount: lowStockBalances.items.length,
      todayMovementsCount,
      recentMovements: recentMovementsPage.items.map((item) => ({
        id: item.id,
        movementType: item.movementType,
        productName: item.product.name,
        productSku: item.product.sku,
        warehouseName: item.warehouse.name,
        quantity: item.quantity,
        balanceAfter: item.balanceAfter,
        unit: item.product.unit,
        reason: item.reason,
        referenceNo: item.referenceNo,
        createdByFullName: item.createdBy.fullName,
        createdAt: item.createdAt,
      })),
    };
  }
}
