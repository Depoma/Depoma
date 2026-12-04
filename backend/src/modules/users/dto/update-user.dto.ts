import { RecordStatus, UserRole } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(120, { message: 'نام و نام خانوادگی نباید بیشتر از ۱۲۰ کاراکتر باشد.' })
  fullName?: string;

  @IsOptional()
  @IsIn([UserRole.ADMIN, UserRole.OPERATOR, UserRole.MANAGER], {
    message: 'نقش کاربر معتبر نیست.',
  })
  role?: UserRole;

  @IsOptional()
  @IsIn([RecordStatus.ACTIVE, RecordStatus.INACTIVE], {
    message: 'وضعیت کاربر فقط می‌تواند ACTIVE یا INACTIVE باشد.',
  })
  status?: RecordStatus;
}
