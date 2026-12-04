import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'نام کالا الزامی است.' })
  @MinLength(2, { message: 'نام کالا باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(150, { message: 'نام کالا نباید بیشتر از ۱۵۰ کاراکتر باشد.' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'کد کالا (SKU) الزامی است.' })
  @MinLength(2, { message: 'کد کالا باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(64, { message: 'کد کالا نباید بیشتر از ۶۴ کاراکتر باشد.' })
  @Matches(/^[A-Za-z0-9-]+$/, {
    message: 'کد کالا (SKU) فقط می‌تواند شامل حروف انگلیسی، اعداد و خط تیره (-) باشد.',
  })
  sku: string;

  @IsUUID('4', { message: 'شناسه دسته‌بندی معتبر نیست.' })
  categoryId: string;

  @IsString()
  @IsNotEmpty({ message: 'واحد شمارش الزامی است.' })
  @MinLength(1)
  @MaxLength(30, { message: 'واحد شمارش نباید بیشتر از ۳۰ کاراکتر باشد.' })
  unit: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'حداقل موجودی باید عدد صحیح باشد.' })
  @Min(0, { message: 'حداقل موجودی نمی‌تواند منفی باشد.' })
  minimumStock?: number = 0;

  @IsOptional()
  @IsString()
  description?: string;
}
