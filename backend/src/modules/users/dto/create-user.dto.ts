import { UserRole } from '@prisma/client';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'نام و نام خانوادگی الزامی است.' })
  @MinLength(2, { message: 'نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(120, { message: 'نام و نام خانوادگی نباید بیشتر از ۱۲۰ کاراکتر باشد.' })
  fullName: string;

  @IsEmail({}, { message: 'لطفاً یک نشانی ایمیل معتبر وارد کنید.' })
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(6, { message: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' })
  @MaxLength(128)
  password: string;

  @IsIn([UserRole.ADMIN, UserRole.OPERATOR, UserRole.MANAGER], {
    message: 'نقش کاربر فقط می‌تواند ADMIN، OPERATOR یا MANAGER باشد.',
  })
  role: UserRole;
}
