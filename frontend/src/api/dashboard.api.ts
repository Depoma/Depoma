import { apiRequest } from './client';
import type { MovementType } from './inventory.api';

export interface DashboardSummary {
  totalActiveProducts: number;
  totalAccessibleWarehouses: number;
  lowStockItemsCount: number;
  todayMovementsCount: number;
  recentMovements: Array<{
    id: string;
    movementType: MovementType;
    productName: string;
    productSku: string;
    warehouseName: string;
    quantity: number;
    balanceAfter: number;
    unit: string;
    reason: string;
    referenceNo: string | null;
    createdByFullName: string;
    createdAt: string;
  }>;
}

export function fetchDashboardSummary(warehouseId?: string): Promise<DashboardSummary> {
  const suffix = warehouseId ? `?warehouseId=${warehouseId}` : '';
  return apiRequest<DashboardSummary>(`/dashboard/summary${suffix}`);
}
