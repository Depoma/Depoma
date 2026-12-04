import { RecordStatus, UserRole } from '@prisma/client';

export interface AssignedWarehouseSummary {
  id: string;
  name: string;
  code: string;
  status: RecordStatus;
}

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: RecordStatus;
  assignedWarehouseIds: string[];
  assignedWarehouses: AssignedWarehouseSummary[];
}
