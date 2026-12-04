import type { PaginationMeta, PaginatedResponse, ListResponse } from './catalog.api';
import { apiRequest } from './client';

export type MovementType = 'IN' | 'OUT';

export interface InventoryBalanceItem {
  balanceId: string;
  warehouse: {
    id: string;
    name: string;
    code: string;
  };
  product: {
    id: string;
    name: string;
    sku: string;
    categoryName: string;
    unit: string;
    minimumStock: number;
    status: 'ACTIVE' | 'ARCHIVED';
  };
  quantity: number;
  isLowStock: boolean;
  updatedAt: string;
}

export interface StockMovementItem {
  id: string;
  movementType: MovementType;
  warehouse: {
    id: string;
    name: string;
    code: string;
  };
  product: {
    id: string;
    name: string;
    sku: string;
    unit: string;
  };
  quantity: number;
  balanceAfter: number;
  reason: string;
  referenceNo: string | null;
  description: string | null;
  createdBy: {
    id: string;
    fullName: string;
  };
  createdAt: string;
}

export interface CreateStockMovementPayload {
  warehouseId: string;
  productId: string;
  quantity: number;
  reason: string;
  referenceNo?: string;
  description?: string;
}

export interface StockMovementResult {
  movement: {
    id: string;
    movementType: MovementType;
    warehouseId: string;
    productId: string;
    quantity: number;
    balanceAfter: number;
    reason: string;
    referenceNo: string | null;
    description: string | null;
    createdBy: { id: string; fullName: string };
    createdAt: string;
  };
  currentBalance: number;
}

export interface BalancesQueryParams {
  warehouseId?: string;
  productId?: string;
  lowStockOnly?: boolean;
}

export interface MovementsQueryParams {
  warehouseId?: string;
  productId?: string;
  movementType?: MovementType | '';
  page?: number;
  limit?: number;
}

export function fetchInventoryBalances(
  params: BalancesQueryParams = {},
): Promise<ListResponse<InventoryBalanceItem>> {
  const qs = new URLSearchParams();
  if (params.warehouseId) qs.set('warehouseId', params.warehouseId);
  if (params.productId) qs.set('productId', params.productId);
  if (params.lowStockOnly) qs.set('lowStockOnly', 'true');

  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ListResponse<InventoryBalanceItem>>(`/inventory/balances${suffix}`);
}

export function recordStockReceipt(
  payload: CreateStockMovementPayload,
): Promise<StockMovementResult> {
  return apiRequest<StockMovementResult>('/inventory/receipts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordStockIssue(
  payload: CreateStockMovementPayload,
): Promise<StockMovementResult> {
  return apiRequest<StockMovementResult>('/inventory/issues', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchInventoryMovements(
  params: MovementsQueryParams = {},
): Promise<PaginatedResponse<StockMovementItem> & { meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.warehouseId) qs.set('warehouseId', params.warehouseId);
  if (params.productId) qs.set('productId', params.productId);
  if (params.movementType) qs.set('movementType', params.movementType);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<PaginatedResponse<StockMovementItem>>(`/inventory/movements${suffix}`);
}
