import { IsUUID } from 'class-validator';

export class AssignOperatorDto {
  @IsUUID('4', { message: 'شناسه کاربر معتبر نیست.' })
  userId: string;
}
