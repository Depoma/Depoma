import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssetDto } from './dto/create-asset.dto';

@Injectable()
export class AssetsService {
    constructor(private readonly prisma: PrismaService) {}

    async findAll() {
        return this.prisma.asset.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                seller: {
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                    },
                },
            },
        });
    }

    async create(dto: CreateAssetDto) {
        return this.prisma.asset.create({
            data: {
                sellerId: dto.sellerId,
                title: dto.title,
                description: dto.description,
                category: dto.category,
                price: dto.price,
                fileUrl: dto.fileUrl,
                thumbnailUrl: dto.thumbnailUrl,
                isPublished: dto.isPublished ?? false,
            },
        });
    }
}