import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RecordStatus } from '@prisma/client';
import { DomainException } from '../../common/exceptions/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return {
      items: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        description: cat.description,
        productCount: cat._count.products,
        createdAt: cat.createdAt,
        updatedAt: cat.updatedAt,
      })),
    };
  }

  async createCategory(dto: CreateCategoryDto) {
    const normalizedName = dto.name.trim();
    const existing = await this.prisma.category.findUnique({
      where: { name: normalizedName },
    });

    if (existing) {
      throw new DomainException(
        'DUPLICATE_CATEGORY_NAME',
        'این نام دسته‌بندی قبلاً ثبت شده است.',
        HttpStatus.CONFLICT,
        { name: normalizedName },
      );
    }

    return this.prisma.category.create({
      data: {
        name: normalizedName,
        description: dto.description?.trim() || null,
      },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new DomainException(
        'CATEGORY_NOT_FOUND',
        'دسته‌بندی مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    const nextName = dto.name?.trim();
    if (nextName && nextName !== existing.name) {
      const duplicate = await this.prisma.category.findUnique({
        where: { name: nextName },
      });
      if (duplicate) {
        throw new DomainException(
          'DUPLICATE_CATEGORY_NAME',
          'این نام دسته‌بندی قبلاً ثبت شده است.',
          HttpStatus.CONFLICT,
          { name: nextName },
        );
      }
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
      },
    });
  }

  async listProducts(query: QueryProductsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { sku: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      }),
    ]);

    return {
      items: products.map((product) => this.mapProduct(product)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getProductById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    if (!product) {
      throw new DomainException(
        'PRODUCT_NOT_FOUND',
        'کالای مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    return this.mapProduct(product);
  }

  async createProduct(dto: CreateProductDto) {
    const normalizedSku = dto.sku.trim().toUpperCase();

    const [existingSku, category] = await Promise.all([
      this.prisma.product.findUnique({ where: { sku: normalizedSku } }),
      this.prisma.category.findUnique({ where: { id: dto.categoryId } }),
    ]);

    if (existingSku) {
      throw new DomainException(
        'DUPLICATE_SKU',
        'این کد کالا (SKU) قبلاً ثبت شده است.',
        HttpStatus.CONFLICT,
        { sku: normalizedSku },
      );
    }

    if (!category) {
      throw new DomainException(
        'CATEGORY_NOT_FOUND',
        'دسته‌بندی انتخاب‌شده یافت نشد.',
        HttpStatus.NOT_FOUND,
        { categoryId: dto.categoryId },
      );
    }

    const created = await this.prisma.product.create({
      data: {
        name: dto.name.trim(),
        sku: normalizedSku,
        categoryId: dto.categoryId,
        unit: dto.unit.trim(),
        minimumStock: dto.minimumStock ?? 0,
        description: dto.description?.trim() || null,
        status: RecordStatus.ACTIVE,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    return this.mapProduct(created);
  }

  async updateProduct(id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new DomainException(
        'PRODUCT_NOT_FOUND',
        'کالای مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    const nextSku = dto.sku?.trim().toUpperCase();
    if (nextSku && nextSku !== existing.sku) {
      const duplicate = await this.prisma.product.findUnique({
        where: { sku: nextSku },
      });
      if (duplicate) {
        throw new DomainException(
          'DUPLICATE_SKU',
          'این کد کالا (SKU) قبلاً ثبت شده است.',
          HttpStatus.CONFLICT,
          { sku: nextSku },
        );
      }
    }

    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new DomainException(
          'CATEGORY_NOT_FOUND',
          'دسته‌بندی انتخاب‌شده یافت نشد.',
          HttpStatus.NOT_FOUND,
        );
      }
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(nextSku !== undefined ? { sku: nextSku } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit.trim() } : {}),
        ...(dto.minimumStock !== undefined ? { minimumStock: dto.minimumStock } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    return this.mapProduct(updated);
  }

  private mapProduct(product: {
    id: string;
    name: string;
    sku: string;
    categoryId: string;
    unit: string;
    minimumStock: number;
    description: string | null;
    status: RecordStatus;
    createdAt: Date;
    updatedAt: Date;
    category: { id: string; name: string };
  }) {
    return {
      id: product.id,
      name: product.name,
      sku: product.sku,
      categoryId: product.categoryId,
      categoryName: product.category.name,
      unit: product.unit,
      minimumStock: product.minimumStock,
      description: product.description,
      status: product.status,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
