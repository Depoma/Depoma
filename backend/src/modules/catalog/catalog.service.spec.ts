import { HttpStatus } from '@nestjs/common';
import { RecordStatus } from '@prisma/client';
import { DomainException } from '../../common/exceptions/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let service: CatalogService;
  let prismaMock: {
    category: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    product: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prismaMock = {
      category: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      product: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    service = new CatalogService(prismaMock as unknown as PrismaService);
  });

  it('rejects duplicate category names with 409 DUPLICATE_CATEGORY_NAME', async () => {
    prismaMock.category.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      name: 'تجهیزات شبکه',
    });

    await expect(
      service.createCategory({ name: 'تجهیزات شبکه' }),
    ).rejects.toMatchObject({
      errorCode: 'DUPLICATE_CATEGORY_NAME',
      status: HttpStatus.CONFLICT,
    });
  });

  it('normalizes SKU to uppercase and creates product', async () => {
    prismaMock.product.findUnique.mockResolvedValueOnce(null);
    prismaMock.category.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      name: 'تجهیزات شبکه',
    });
    prismaMock.product.create.mockResolvedValueOnce({
      id: 'prod-1',
      name: 'مودم هواوی',
      sku: 'NET-HW-8245',
      categoryId: 'cat-1',
      unit: 'عدد',
      minimumStock: 10,
      description: null,
      status: RecordStatus.ACTIVE,
      createdAt: new Date('2026-11-08T18:00:00.000Z'),
      updatedAt: new Date('2026-11-08T18:00:00.000Z'),
      category: { id: 'cat-1', name: 'تجهیزات شبکه' },
    });

    const result = await service.createProduct({
      name: 'مودم هواوی',
      sku: 'net-hw-8245',
      categoryId: 'cat-1',
      unit: 'عدد',
      minimumStock: 10,
    });

    expect(result.sku).toBe('NET-HW-8245');
    expect(result.categoryName).toBe('تجهیزات شبکه');
  });

  it('rejects duplicate SKU with 409 DUPLICATE_SKU', async () => {
    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      sku: 'NET-HW-8245',
    });
    prismaMock.category.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      name: 'تجهیزات شبکه',
    });

    try {
      await service.createProduct({
        name: 'مودم جدید',
        sku: 'net-hw-8245',
        categoryId: 'cat-1',
        unit: 'عدد',
        minimumStock: 5,
      });
      fail('Expected DomainException');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainException);
      expect((err as DomainException).errorCode).toBe('DUPLICATE_SKU');
      expect((err as DomainException).getStatus()).toBe(HttpStatus.CONFLICT);
    }
  });

  it('returns standardized paginated product list', async () => {
    prismaMock.product.count.mockResolvedValueOnce(1);
    prismaMock.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-1',
        name: 'مودم هواوی',
        sku: 'NET-HW-8245',
        categoryId: 'cat-1',
        unit: 'عدد',
        minimumStock: 10,
        description: null,
        status: RecordStatus.ACTIVE,
        createdAt: new Date('2026-11-08T18:00:00.000Z'),
        updatedAt: new Date('2026-11-08T18:00:00.000Z'),
        category: { id: 'cat-1', name: 'تجهیزات شبکه' },
      },
    ]);

    const res = await service.listProducts({ page: 1, limit: 10 });
    expect(res.items).toHaveLength(1);
    expect(res.meta).toEqual({
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });
});
