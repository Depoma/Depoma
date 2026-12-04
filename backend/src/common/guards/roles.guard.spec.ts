import { ExecutionContext, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  const makeContext = (role?: UserRole): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { id: 'u-1', role } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it('allows access when no roles metadata is defined', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce(undefined);
    expect(guard.canActivate(makeContext(UserRole.MANAGER))).toBe(true);
  });

  it('rejects MANAGER attempting OPERATOR/ADMIN action with 403 FORBIDDEN_ROLE', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce([UserRole.ADMIN, UserRole.OPERATOR]);

    expect(() => guard.canActivate(makeContext(UserRole.MANAGER))).toThrow(
      expect.objectContaining({
        errorCode: 'FORBIDDEN_ROLE',
        status: HttpStatus.FORBIDDEN,
      }),
    );
  });

  it('allows OPERATOR when role is included', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce([UserRole.ADMIN, UserRole.OPERATOR]);

    expect(guard.canActivate(makeContext(UserRole.OPERATOR))).toBe(true);
  });
});
