import { RecordStatus } from '@prisma/client';
import { IsIn, IsOptional } from 'class-validator';

export class QueryWarehousesDto {
  @IsOptional()
  @IsIn([RecordStatus.ACTIVE, RecordStatus.INACTIVE])
  status?: RecordStatus;
}
