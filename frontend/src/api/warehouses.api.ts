import type { ListResponse } from './catalog.api';
import { apiRequest } from './client';

export interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  address: string | null;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  operatorCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WarehouseOperatorAssignment {
  assignmentId: string;
  userId: string;
  fullName: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  assignedBy: string;
  assignedAt: string;
}

export interface WarehouseDetailItem extends WarehouseItem {
  assignedOperators: WarehouseOperatorAssignment[];
}

export function fetchWarehouses(status?: 'ACTIVE' | 'INACTIVE'): Promise<ListResponse<WarehouseItem>> {
  const suffix = status ? `?status=${status}` : '';
  return apiRequest<ListResponse<WarehouseItem>>(`/warehouses${suffix}`);
}

export function fetchWarehouseDetail(id: string): Promise<WarehouseDetailItem> {
  return apiRequest<WarehouseDetailItem>(`/warehouses/${id}`);
}

export function createWarehouse(payload: {
  name: string;
  code: string;
  address?: string;
  description?: string;
}): Promise<WarehouseItem> {
  return apiRequest<WarehouseItem>('/warehouses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateWarehouse(
  id: string,
  payload: {
    name?: string;
    code?: string;
    address?: string;
    description?: string;
    status?: 'ACTIVE' | 'INACTIVE';
  },
): Promise<WarehouseItem> {
  return apiRequest<WarehouseItem>(`/warehouses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function assignWarehouseOperator(warehouseId: string, userId: string) {
  return apiRequest(`/warehouses/${warehouseId}/operators`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function revokeWarehouseOperator(warehouseId: string, userId: string) {
  return apiRequest(`/warehouses/${warehouseId}/operators/${userId}`, {
    method: 'DELETE',
  });
}
