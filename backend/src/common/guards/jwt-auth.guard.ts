import { HttpStatus, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DomainException } from '../exceptions/domain.exception';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  override handleRequest<TUser>(err: unknown, user: TUser): TUser {
    if (err) {
      throw err instanceof Error ? err : new Error('Authentication failed');
    }

    if (!user) {
      throw new DomainException(
        'AUTH_TOKEN_EXPIRED',
        'نشست کاربری شما نامعتبر است یا منقضی شده است. لطفاً دوباره وارد شوید.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return user;
  }
}
