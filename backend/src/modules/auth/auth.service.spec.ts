import { HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users/users.service';

describe('AuthService & JwtStrategy', () => {
  let authService: AuthService;
  let jwtStrategy: JwtStrategy;
  let usersServiceMock: {
    findByEmailForAuth: jest.Mock;
    findAuthenticatedById: jest.Mock;
  };
  let jwtServiceMock: {
    signAsync: jest.Mock;
  };

  beforeEach(() => {
    usersServiceMock = {
      findByEmailForAuth: jest.fn(),
      findAuthenticatedById: jest.fn(),
    };
    jwtServiceMock = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };

    authService = new AuthService(
      usersServiceMock as unknown as UsersService,
      jwtServiceMock as unknown as JwtService,
    );
    jwtStrategy = new JwtStrategy(usersServiceMock as unknown as UsersService);
  });

  it('signs in an ACTIVE user with valid password and returns JWT + warehouses', async () => {
    const hash = await bcrypt.hash('Depoma@1234', 10);
    usersServiceMock.findByEmailForAuth.mockResolvedValueOnce({
      id: 'user-1',
      fullName: 'علی رضایی',
      email: 'operator@depoma.ir',
      passwordHash: hash,
      role: UserRole.OPERATOR,
      status: RecordStatus.ACTIVE,
      assignedWarehouses: [
        {
          warehouse: {
            id: 'wh-1',
            name: 'انبار مرکزی تهران',
            code: 'WH-THR-01',
            status: RecordStatus.ACTIVE,
          },
        },
      ],
    });

    const result = await authService.login({
      email: 'operator@depoma.ir',
      password: 'Depoma@1234',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.role).toBe(UserRole.OPERATOR);
    expect(result.user.assignedWarehouseIds).toEqual(['wh-1']);
  });

  it('rejects wrong password with 401 AUTH_INVALID_CREDENTIALS', async () => {
    const hash = await bcrypt.hash('CorrectPass123', 10);
    usersServiceMock.findByEmailForAuth.mockResolvedValueOnce({
      id: 'user-1',
      email: 'operator@depoma.ir',
      passwordHash: hash,
      role: UserRole.OPERATOR,
      status: RecordStatus.ACTIVE,
      assignedWarehouses: [],
    });

    await expect(
      authService.login({ email: 'operator@depoma.ir', password: 'WrongPassword' }),
    ).rejects.toMatchObject({
      errorCode: 'AUTH_INVALID_CREDENTIALS',
      status: HttpStatus.UNAUTHORIZED,
    });
  });

  it('rejects INACTIVE account on login with 403 ACCOUNT_INACTIVE', async () => {
    const hash = await bcrypt.hash('Depoma@1234', 10);
    usersServiceMock.findByEmailForAuth.mockResolvedValueOnce({
      id: 'user-inactive',
      email: 'n.hosseini@depoma.ir',
      passwordHash: hash,
      role: UserRole.OPERATOR,
      status: RecordStatus.INACTIVE,
      assignedWarehouses: [],
    });

    await expect(
      authService.login({ email: 'n.hosseini@depoma.ir', password: 'Depoma@1234' }),
    ).rejects.toMatchObject({
      errorCode: 'ACCOUNT_INACTIVE',
      status: HttpStatus.FORBIDDEN,
    });
  });

  it('rejects deactivated users in JwtStrategy.validate via live DB lookup', async () => {
    usersServiceMock.findAuthenticatedById.mockResolvedValueOnce({
      id: 'user-1',
      fullName: 'علی رضایی',
      email: 'operator@depoma.ir',
      role: UserRole.OPERATOR,
      status: RecordStatus.INACTIVE,
      assignedWarehouseIds: [],
      assignedWarehouses: [],
    });

    await expect(
      jwtStrategy.validate({
        sub: 'user-1',
        email: 'operator@depoma.ir',
        role: UserRole.OPERATOR,
      }),
    ).rejects.toMatchObject({
      errorCode: 'ACCOUNT_INACTIVE',
      status: HttpStatus.FORBIDDEN,
    });
  });
});
