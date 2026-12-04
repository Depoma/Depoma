import { HttpStatus, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { RecordStatus, UserRole } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DomainException } from '../../common/exceptions/domain.exception';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { UsersService } from '../users/users.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export const getJwtSecret = (): string =>
  process.env.JWT_SECRET || 'depoma-local-dev-jwt-secret-key-min-32-chars';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  /**
   * Live DB verification on every authenticated request:
   * ensures deactivated users (status !== 'ACTIVE') are rejected immediately
   * and attaches fresh DB role + assigned warehouses to request.user.
   */
  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.usersService.findAuthenticatedById(payload.sub);

    if (!user) {
      throw new DomainException(
        'AUTH_TOKEN_EXPIRED',
        'نشست کاربری معتبر نیست. لطفاً دوباره وارد شوید.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (user.status !== RecordStatus.ACTIVE) {
      throw new DomainException(
        'ACCOUNT_INACTIVE',
        'حساب کاربری شما غیرفعال شده است. لطفاً با مدیر سیستم تماس بگیرید.',
        HttpStatus.FORBIDDEN,
      );
    }

    return user;
  }
}
