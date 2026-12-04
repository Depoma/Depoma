import type { UserRole, UserStatus, AssignedWarehouse } from './auth.api';
import type { ListResponse } from './catalog.api';
import { apiRequest } from './client';

export interface UserAccountItem {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  assignedWarehouses: AssignedWarehouse[];
  createdAt: string;
  updatedAt: string;
}

export function fetchUsers(params?: {
  role?: UserRole | '';
  status?: UserStatus | '';
}): Promise<ListResponse<UserAccountItem>> {
  const qs = new URLSearchParams();
  if (params?.role) qs.set('role', params.role);
  if (params?.status) qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ListResponse<UserAccountItem>>(`/users${suffix}`);
}

export function createUser(payload: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<UserAccountItem> {
  return apiRequest<UserAccountItem>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  id: string,
  payload: {
    fullName?: string;
    role?: UserRole;
    status?: UserStatus;
  },
): Promise<UserAccountItem> {
  return apiRequest<UserAccountItem>(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
