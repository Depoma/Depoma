import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateStockMovementDto {
  @IsUUID('4', { message: 'شناسه انبار معتبر نیست.' })
  warehouseId: string;

  @IsUUID('4', { message: 'شناسه کالا معتبر نیست.' })
  productId: string;

  @Type(() => Number)
  @IsInt({ message: 'تعداد باید عدد صحیح باشد.' })
  @Min(1, { message: 'تعداد باید حداقل ۱ باشد.' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'علت عملیات الزامی است.' })
  @MinLength(2, { message: 'علت عملیات باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(120, { message: 'علت عملیات نباید بیشتر از ۱۲۰ کاراکتر باشد.' })
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(64, { message: 'شماره مرجع نباید بیشتر از ۶۴ کاراکتر باشد.' })
  referenceNo?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
