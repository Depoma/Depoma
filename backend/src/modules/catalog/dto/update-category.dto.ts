import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'نام دسته‌بندی باید حداقل ۲ کاراکتر باشد.' })
  @MaxLength(100, { message: 'نام دسته‌بندی نباید بیشتر از ۱۰۰ کاراکتر باشد.' })
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
