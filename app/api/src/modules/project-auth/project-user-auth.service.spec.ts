import * as argon2 from 'argon2';
import { hashToken } from '@baas/crypto-utils';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import type { ApiKeyContext } from '../project/api-key-context';
import { ProjectUserTokenService } from './project-user-token.service';
import { ProjectUserAuthService } from './project-user-auth.service';

describe('ProjectUserAuthService', () => {
  const projectId = 'project-1';
  const userId = 'c0a80101-0000-4000-8000-000000000001';
  const context: ApiKeyContext = {
    projectId,
    schemaName: 'proj_0123456789abcdef01234567',
    role: 'anon',
    apiKeyRole: 'anon',
    apiKeyId: 'key-1',
  };
  const tenantUser = {
    id: userId,
    email: 'person@example.com',
    role: 'authenticated',
    metadata: {},
    is_verified: false,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    password_hash: null as string | null,
  };
  const transaction = {
    $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    $queryRawUnsafe: jest.fn(),
    projectUserRefreshToken: {
      create: jest.fn().mockResolvedValue({ id: 'refresh-2' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    projectUserAuthToken: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'auth-token-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
    projectUserRefreshToken: {
      create: jest.fn().mockResolvedValue({ id: 'refresh-1' }),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    projectUserAuthToken: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    project: { findUnique: jest.fn() },
    projectAuthSettings: { findUnique: jest.fn() },
    projectUserAuthEvent: { create: jest.fn() },
  };
  const tokenService = {
    issueAccessToken: jest.fn().mockResolvedValue('signed-access-token'),
  };
  const emailService = {
    sendVerificationLink: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetLink: jest.fn().mockResolvedValue(undefined),
  };
  let service: ProjectUserAuthService;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await argon2.hash('correct horse battery staple', {
      type: argon2.argon2id,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    transaction.$executeRawUnsafe.mockResolvedValue(1);
    transaction.projectUserRefreshToken.create.mockResolvedValue({
      id: 'refresh-2',
    });
    transaction.projectUserRefreshToken.updateMany.mockResolvedValue({
      count: 1,
    });
    transaction.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_0123456789' }]);
      }
      if (sql.includes('INSERT INTO')) {
        return Promise.resolve([{ ...tenantUser }]);
      }
      if (sql.includes('password_hash')) {
        return Promise.resolve([
          { ...tenantUser, password_hash: passwordHash },
        ]);
      }
      return Promise.resolve([{ ...tenantUser }]);
    });
    prisma.projectUserRefreshToken.create.mockResolvedValue({
      id: 'refresh-1',
    });
    prisma.projectAuthSettings.findUnique.mockResolvedValue(null);
    prisma.projectUserAuthEvent.create.mockResolvedValue({ id: 'event-1' });
    prisma.projectUserRefreshToken.findFirst.mockResolvedValue({
      id: 'refresh-old',
      projectId,
      userId,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.projectUserRefreshToken.updateMany.mockResolvedValue({ count: 1 });
    transaction.projectUserAuthToken.deleteMany.mockResolvedValue({ count: 0 });
    transaction.projectUserAuthToken.create.mockResolvedValue({
      id: 'auth-token-1',
    });
    transaction.projectUserAuthToken.updateMany.mockResolvedValue({
      count: 1,
    });
    prisma.projectUserAuthToken.updateMany.mockResolvedValue({ count: 1 });
    prisma.projectUserAuthToken.deleteMany.mockResolvedValue({ count: 0 });
    prisma.projectUserAuthToken.findFirst.mockResolvedValue(null);
    tokenService.issueAccessToken.mockResolvedValue('signed-access-token');
    service = new ProjectUserAuthService(
      prisma as unknown as PrismaService,
      tokenService as unknown as ProjectUserTokenService,
      emailService as never,
    );
  });

  it('creates unverified users and sends a project-scoped verification email by default', async () => {
    const response = await service.signup(context, {
      email: ' Person@Example.com ',
      password: 'correct horse battery staple',
    });

    expect(transaction.$queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining(
        'INSERT INTO "proj_0123456789abcdef01234567"."users"',
      ),
      'person@example.com',
      expect.any(String),
    );
    const savedHash = transaction.$queryRawUnsafe.mock.calls[1]?.[2] as string;
    expect(await argon2.verify(savedHash, 'correct horse battery staple')).toBe(
      true,
    );
    expect(response).toMatchObject({
      confirmationRequired: true,
      user: {
        id: userId,
        email: 'person@example.com',
        role: 'authenticated',
        emailVerified: false,
        disabled: false,
      },
    });
    expect(response.user).not.toHaveProperty('password_hash');
    expect(prisma.projectUserRefreshToken.create).not.toHaveBeenCalled();
    expect(transaction.projectUserAuthToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        projectId,
        userId,
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
        type: 'EMAIL_VERIFICATION',
      }),
    });
    expect(emailService.sendVerificationLink).toHaveBeenCalledWith(
      'person@example.com',
      expect.any(String),
      projectId,
    );
    const rawToken = emailService.sendVerificationLink.mock.calls[0]?.[1];
    const storedHash =
      transaction.projectUserAuthToken.create.mock.calls[0]?.[0].data.tokenHash;
    expect(storedHash).toBe(hashToken(rawToken));
    expect(storedHash).not.toBe(rawToken);
    expect(response).not.toHaveProperty('refreshToken');
  });

  it('signs in with a normalized email and updates the last sign-in timestamp', async () => {
    prisma.projectAuthSettings.findUnique.mockResolvedValue({
      requireEmailVerification: false,
    });
    const response = await service.signin(context, {
      email: ' Person@Example.com ',
      password: 'correct horse battery staple',
    });

    expect(transaction.$queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('WHERE lower(email) = $1'),
      'person@example.com',
    );
    expect(transaction.$executeRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('SET last_sign_in_at = NOW()'),
      userId,
    );
    expect(response.user).toMatchObject({
      id: userId,
      email: 'person@example.com',
      role: 'authenticated',
    });
    expect(response.user).not.toHaveProperty('password_hash');
    expect(prisma.projectUserRefreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        projectId,
        userId,
        tokenHash: expect.any(String),
      }),
    });
  });

  it('blocks unverified sign-in when email verification is required', async () => {
    await expect(
      service.signin(context, {
        email: 'person@example.com',
        password: 'correct horse battery staple',
      }),
    ).rejects.toThrow('Email address must be verified');
    expect(prisma.projectUserRefreshToken.create).not.toHaveBeenCalled();
  });

  it('issues tokens immediately when the project disables required verification', async () => {
    prisma.projectAuthSettings.findUnique.mockResolvedValue({
      allowSignups: true,
      requireEmailVerification: false,
    });

    const response = await service.signup(context, {
      email: 'person@example.com',
      password: 'correct horse battery staple',
    });

    expect(response).toMatchObject({
      confirmationRequired: false,
      accessToken: 'signed-access-token',
      user: { emailVerified: false },
    });
    expect(emailService.sendVerificationLink).not.toHaveBeenCalled();
    expect(prisma.projectUserRefreshToken.create).toHaveBeenCalled();
  });

  it('verifies a project user with a valid single-use token', async () => {
    prisma.project.findUnique.mockResolvedValue({
      id: projectId,
      schemaName: context.schemaName,
      status: 'ACTIVE',
    });
    prisma.projectUserAuthToken.findFirst.mockResolvedValue({
      id: 'auth-token-1',
      userId,
    });

    await expect(
      service.verifyEmail(projectId, 'raw-verification-token'),
    ).resolves.toEqual({ verified: true });
    expect(prisma.projectUserAuthToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'auth-token-1',
          consumedAt: null,
        }),
      }),
    );
    expect(transaction.$executeRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('SET is_verified = TRUE'),
      userId,
    );
  });

  it('returns the same password-reset response when the email is not registered', async () => {
    transaction.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_0123456789' }]);
      }
      return Promise.resolve([]);
    });

    await expect(
      service.requestPasswordReset(context, 'unknown@example.com'),
    ).resolves.toEqual({
      message: 'If an account exists for that email, a message is on its way.',
    });
    expect(emailService.sendPasswordResetLink).not.toHaveBeenCalled();
  });

  it('resets the password once and revokes existing refresh sessions', async () => {
    prisma.project.findUnique.mockResolvedValue({
      id: projectId,
      schemaName: context.schemaName,
      status: 'ACTIVE',
    });
    prisma.projectUserAuthToken.findFirst.mockResolvedValue({
      id: 'auth-token-1',
      userId,
    });

    await expect(
      service.resetPassword(
        projectId,
        'raw-password-reset-token',
        'a new secure password',
      ),
    ).resolves.toEqual({ passwordReset: true });

    expect(transaction.projectUserAuthToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'auth-token-1',
          consumedAt: null,
        }),
        data: { consumedAt: expect.any(Date) },
      }),
    );
    expect(transaction.projectUserRefreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId, userId, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      }),
    );
    const updatedPassword = transaction.$executeRawUnsafe.mock.calls.find(
      ([query]) => String(query).includes('SET password_hash'),
    );
    expect(updatedPassword?.[1]).not.toBe('a new secure password');
    expect(
      await argon2.verify(
        updatedPassword?.[1] as string,
        'a new secure password',
      ),
    ).toBe(true);
  });

  it('rejects invalid credentials without issuing tokens', async () => {
    await expect(
      service.signin(context, {
        email: 'person@example.com',
        password: 'incorrect password',
      }),
    ).rejects.toThrow('Email or password is incorrect');

    expect(tokenService.issueAccessToken).not.toHaveBeenCalled();
    expect(prisma.projectUserRefreshToken.create).not.toHaveBeenCalled();
    expect(prisma.projectUserAuthEvent.create).toHaveBeenCalledWith({
      data: {
        projectId,
        userId,
        eventType: 'user.sign_in_failed',
        metadata: { reason: 'invalid_credentials' },
      },
    });
  });

  it('rotates refresh tokens and stores only their hash', async () => {
    prisma.projectAuthSettings.findUnique.mockResolvedValue({
      requireEmailVerification: false,
    });
    transaction.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_0123456789' }]);
      }
      return Promise.resolve([{ ...tenantUser }]);
    });

    const response = await service.refresh(
      context,
      'raw-refresh-token-value-123456',
    );

    expect(prisma.projectUserRefreshToken.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ projectId }),
      }),
    );
    expect(transaction.projectUserRefreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'refresh-old',
          revokedAt: null,
        }),
        data: { revokedAt: expect.any(Date) },
      }),
    );
    expect(transaction.projectUserRefreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        projectId,
        userId,
        tokenHash: expect.any(String),
      }),
    });
    expect(response.accessToken).toBe('signed-access-token');
  });

  it('does not allow service keys to create project-user accounts', async () => {
    await expect(
      service.signup(
        { ...context, role: 'service', apiKeyRole: 'service' },
        {
          email: 'person@example.com',
          password: 'correct horse battery staple',
        },
      ),
    ).rejects.toThrow('Project user authentication requires an anon API key');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects new signups when the project owner disabled public signup', async () => {
    prisma.projectAuthSettings.findUnique.mockResolvedValue({
      allowSignups: false,
    });

    await expect(
      service.signup(context, {
        email: 'person@example.com',
        password: 'correct horse battery staple',
      }),
    ).rejects.toThrow('Project signups are disabled');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
