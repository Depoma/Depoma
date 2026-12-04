import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { DomainException } from '../../common/exceptions/domain.exception';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailForAuth(dto.email);

    if (!user) {
      throw new DomainException(
        'AUTH_INVALID_CREDENTIALS',
        'ایمیل یا رمز عبور واردشده اشتباه است.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new DomainException(
        'AUTH_INVALID_CREDENTIALS',
        'ایمیل یا رمز عبور واردشده اشتباه است.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (user.status !== RecordStatus.ACTIVE) {
      throw new DomainException(
        'ACCOUNT_INACTIVE',
        'حساب کاربری شما غیرفعال است. لطفاً با مدیر سیستم تماس بگیرید.',
        HttpStatus.FORBIDDEN,
      );
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const assignedWarehouses = user.assignedWarehouses.map((item) => item.warehouse);

    return {
      accessToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        assignedWarehouseIds: assignedWarehouses.map((w) => w.id),
        assignedWarehouses,
      },
    };
  }

  getMe(user: AuthenticatedUser) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      status: user.status,
      assignedWarehouseIds: user.assignedWarehouseIds,
      assignedWarehouses: user.assignedWarehouses,
    };
  }

  logout() {
    return {
      message: 'خروج از حساب کاربری با موفقیت انجام شد.',
    };
  }
}
