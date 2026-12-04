import { apiRequest } from './client';

export type UserRole = 'ADMIN' | 'OPERATOR' | 'MANAGER';
export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface AssignedWarehouse {
  id: string;
  name: string;
  code: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  assignedWarehouseIds: string[];
  assignedWarehouses: AssignedWarehouse[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: SessionUser;
}

export function loginRequest(payload: LoginPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentSession(): Promise<SessionUser> {
  return apiRequest<SessionUser>('/auth/me');
}

export function logoutRequest(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/logout', {
    method: 'POST',
  });
}
