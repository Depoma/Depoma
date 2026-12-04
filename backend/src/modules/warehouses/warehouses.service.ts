import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RecordStatus, UserRole } from '@prisma/client';
import { DomainException } from '../../common/exceptions/domain.exception';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { QueryWarehousesDto } from './dto/query-warehouses.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Server-side resource-level warehouse ownership guard.
   * Rejects OPERATOR users if no assignment exists in warehouse_operators.
   */
  async assertUserHasWarehouseAccess(
    user: AuthenticatedUser,
    warehouseId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    if (user.role !== UserRole.OPERATOR) {
      return;
    }

    const db = tx ?? this.prisma;
    const assignment = await db.warehouseOperator.findUnique({
      where: {
        warehouseId_userId: {
          warehouseId,
          userId: user.id,
        },
      },
    });

    if (!assignment) {
      throw new DomainException(
        'FORBIDDEN_WAREHOUSE_ACCESS',
        'عدم مجوز دسترسی (۴۰۳): شما مجاز به مشاهده یا ثبت عملیات در این انبار نیستید.',
        HttpStatus.FORBIDDEN,
        { warehouseId },
      );
    }
  }

  async listWarehouses(user: AuthenticatedUser, query: QueryWarehousesDto) {
    const where: Prisma.WarehouseWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(user.role === UserRole.OPERATOR
        ? {
            operators: {
              some: { userId: user.id },
            },
          }
        : {}),
    };

    const warehouses = await this.prisma.warehouse.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: { operators: true },
        },
      },
    });

    return {
      items: warehouses.map((wh) => ({
        id: wh.id,
        name: wh.name,
        code: wh.code,
        address: wh.address,
        description: wh.description,
        status: wh.status,
        operatorCount: wh._count.operators,
        createdAt: wh.createdAt,
        updatedAt: wh.updatedAt,
      })),
    };
  }

  async getWarehouseById(id: string, user: AuthenticatedUser) {
    await this.assertUserHasWarehouseAccess(user, id);

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include: {
        operators: {
          orderBy: { assignedAt: 'desc' },
          include: {
            user: {
              select: { id: true, fullName: true, email: true, role: true, status: true },
            },
          },
        },
      },
    });

    if (!warehouse) {
      throw new DomainException(
        'WAREHOUSE_NOT_FOUND',
        'انبار مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      id: warehouse.id,
      name: warehouse.name,
      code: warehouse.code,
      address: warehouse.address,
      description: warehouse.description,
      status: warehouse.status,
      createdAt: warehouse.createdAt,
      updatedAt: warehouse.updatedAt,
      assignedOperators: warehouse.operators.map((op) => ({
        assignmentId: op.id,
        userId: op.user.id,
        fullName: op.user.fullName,
        email: op.user.email,
        status: op.user.status,
        assignedBy: op.assignedBy,
        assignedAt: op.assignedAt,
      })),
    };
  }

  async createWarehouse(dto: CreateWarehouseDto) {
    const normalizedName = dto.name.trim();
    const normalizedCode = dto.code.trim().toUpperCase();

    const duplicate = await this.prisma.warehouse.findFirst({
      where: {
        OR: [{ name: normalizedName }, { code: normalizedCode }],
      },
    });

    if (duplicate) {
      throw new DomainException(
        'DUPLICATE_WAREHOUSE_CODE',
        'انباری با این نام یا کد قبلاً در سامانه ثبت شده است.',
        HttpStatus.CONFLICT,
        { name: normalizedName, code: normalizedCode },
      );
    }

    return this.prisma.warehouse.create({
      data: {
        name: normalizedName,
        code: normalizedCode,
        address: dto.address?.trim() || null,
        description: dto.description?.trim() || null,
        status: RecordStatus.ACTIVE,
      },
    });
  }

  async updateWarehouse(id: string, dto: UpdateWarehouseDto) {
    const existing = await this.prisma.warehouse.findUnique({ where: { id } });
    if (!existing) {
      throw new DomainException(
        'WAREHOUSE_NOT_FOUND',
        'انبار مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    const nextName = dto.name?.trim();
    const nextCode = dto.code?.trim().toUpperCase();

    if ((nextName && nextName !== existing.name) || (nextCode && nextCode !== existing.code)) {
      const duplicate = await this.prisma.warehouse.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(nextName ? [{ name: nextName }] : []),
            ...(nextCode ? [{ code: nextCode }] : []),
          ],
        },
      });

      if (duplicate) {
        throw new DomainException(
          'DUPLICATE_WAREHOUSE_CODE',
          'انباری با این نام یا کد قبلاً در سامانه ثبت شده است.',
          HttpStatus.CONFLICT,
        );
      }
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(nextCode !== undefined ? { code: nextCode } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async assignOperator(warehouseId: string, operatorUserId: string, adminUserId: string) {
    const [warehouse, targetUser] = await Promise.all([
      this.prisma.warehouse.findUnique({ where: { id: warehouseId } }),
      this.usersService.findUserBasicById(operatorUserId),
    ]);

    if (!warehouse) {
      throw new DomainException(
        'WAREHOUSE_NOT_FOUND',
        'انبار مورد نظر یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (!targetUser) {
      throw new DomainException(
        'USER_NOT_FOUND',
        'کاربر انتخاب‌شده یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (targetUser.role !== UserRole.OPERATOR) {
      throw new DomainException(
        'INVALID_OPERATOR_ROLE',
        'فقط کاربران با نقش اپراتور انبار (OPERATOR) قابل تخصیص به انبار هستند.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existingAssignment = await this.prisma.warehouseOperator.findUnique({
      where: {
        warehouseId_userId: {
          warehouseId,
          userId: operatorUserId,
        },
      },
    });

    if (existingAssignment) {
      throw new DomainException(
        'OPERATOR_ALREADY_ASSIGNED',
        'این اپراتور قبلاً به این انبار تخصیص داده شده است.',
        HttpStatus.CONFLICT,
      );
    }

    const assignment = await this.prisma.warehouseOperator.create({
      data: {
        warehouseId,
        userId: operatorUserId,
        assignedBy: adminUserId,
      },
    });

    return {
      id: assignment.id,
      warehouseId: assignment.warehouseId,
      userId: assignment.userId,
      userFullName: targetUser.fullName,
      assignedBy: assignment.assignedBy,
      assignedAt: assignment.assignedAt,
    };
  }

  async revokeOperator(warehouseId: string, operatorUserId: string) {
    const existing = await this.prisma.warehouseOperator.findUnique({
      where: {
        warehouseId_userId: {
          warehouseId,
          userId: operatorUserId,
        },
      },
    });

    if (!existing) {
      throw new DomainException(
        'ASSIGNMENT_NOT_FOUND',
        'تخصیص اپراتور برای این انبار یافت نشد.',
        HttpStatus.NOT_FOUND,
      );
    }

    await this.prisma.warehouseOperator.delete({
      where: { id: existing.id },
    });

    return {
      message: 'دسترسی اپراتور به انبار با موفقیت لغو شد.',
    };
  }
}
