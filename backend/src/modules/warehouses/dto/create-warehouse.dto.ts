import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateWarehouseDto {
  @IsString()
  @IsNotEmpty({ message: 'نام انبار الزامی است.' })
  @MinLength(2, { message: 'نام انبار باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(120, { message: 'نام انبار نباید بیشتر از ۱۲۰ کاراکتر باشد.' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'کد انبار الزامی است.' })
  @MinLength(2, { message: 'کد انبار باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(30, { message: 'کد انبار نباید بیشتر از ۳۰ کاراکتر باشد.' })
  @Matches(/^[A-Za-z0-9-]+$/, {
    message: 'کد انبار فقط می‌تواند شامل حروف انگلیسی، اعداد و خط تیره (-) باشد.',
  })
  code: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
