import {
    IsBoolean,
    IsEnum,
    IsNotEmpty,
    IsNumberString,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
} from 'class-validator';
import { AssetCategory } from '@prisma/client';

export class CreateAssetDto {
    @IsUUID()
    sellerId: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    title: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsEnum(AssetCategory)
    category: AssetCategory;

    @IsNumberString()
    price: string;

    @IsString()
    @IsNotEmpty()
    fileUrl: string;

    @IsOptional()
    @IsString()
    thumbnailUrl?: string;

    @IsOptional()
    @IsBoolean()
    isPublished?: boolean;
}