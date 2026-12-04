import { RecordStatus, UserRole } from '@prisma/client';
import { IsIn, IsOptional } from 'class-validator';

export class QueryUsersDto {
  @IsOptional()
  @IsIn([UserRole.ADMIN, UserRole.OPERATOR, UserRole.MANAGER])
  role?: UserRole;

  @IsOptional()
  @IsIn([RecordStatus.ACTIVE, RecordStatus.INACTIVE])
  status?: RecordStatus;
}
