import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import { ProjectUserAdminService } from './project-user-admin.service';

describe('ProjectUserAdminService', () => {
  const projectId = 'project-1';
  const ownerId = 'owner-1';
  const userId = 'c0a80101-0000-4000-8000-000000000001';
  const transaction = {
    $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    $queryRawUnsafe: jest.fn(),
  };
  const prisma = {
    project: { findFirst: jest.fn() },
    projectUserRefreshToken: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    projectUserAuthToken: { deleteMany: jest.fn() },
    projectUserAuthEvent: { create: jest.fn() },
    projectAuthSettings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  let service: ProjectUserAdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.project.findFirst.mockResolvedValue({
      id: projectId,
      schemaName: 'proj_0123456789abcdef01234567',
      status: 'ACTIVE',
    });
    transaction.$executeRawUnsafe.mockResolvedValue(1);
    prisma.projectUserRefreshToken.findMany.mockResolvedValue([]);
    prisma.projectUserRefreshToken.updateMany.mockResolvedValue({ count: 1 });
    prisma.projectUserAuthToken.deleteMany.mockResolvedValue({ count: 0 });
    prisma.projectUserAuthEvent.create.mockResolvedValue({ id: 'event-1' });
    transaction.$queryRawUnsafe
      .mockResolvedValueOnce([{ rolname: 'role_proj_0123456789' }])
      .mockResolvedValueOnce([{ total: '1', verified: '1' }])
      .mockResolvedValueOnce([
        {
          id: userId,
          email: 'person@example.com',
          role: 'authenticated',
          metadata: { full_name: 'Project User' },
          is_verified: true,
          is_disabled: false,
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          last_sign_in_at: new Date('2026-01-02T00:00:00.000Z'),
        },
      ]);
    service = new ProjectUserAdminService(prisma as unknown as PrismaService);
  });

  it('lists safe tenant-user details for the project owner', async () => {
    const result = await service.listUsers(projectId, ownerId, {
      q: 'person',
      limit: 25,
      offset: 0,
    });

    expect(prisma.project.findFirst).toHaveBeenCalledWith({
      where: { id: projectId, ownerId },
      select: { id: true, schemaName: true, status: true },
    });
    expect(transaction.$queryRawUnsafe).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('email ILIKE'),
      'person',
      25,
      0,
    );
    expect(result).toMatchObject({
      total: 1,
      verifiedCount: 1,
      limit: 25,
      offset: 0,
      items: [
        {
          id: userId,
          email: 'person@example.com',
          emailVerified: true,
          disabled: false,
          lastSignInAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    });
    expect(result.items[0]).not.toHaveProperty('password_hash');
  });

  it('does not access tenant data for a project the caller does not own', async () => {
    prisma.project.findFirst.mockResolvedValue(null);

    await expect(
      service.listUsers(projectId, 'another-owner', {
        limit: 25,
        offset: 0,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not query a tenant database that is not active', async () => {
    prisma.project.findFirst.mockResolvedValue({
      id: projectId,
      schemaName: 'proj_0123456789abcdef01234567',
      status: 'PENDING',
    });

    await expect(
      service.listUsers(projectId, ownerId, {
        limit: 25,
        offset: 0,
      }),
    ).rejects.toThrow('Project database is not active');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates a project user with an Argon2id password hash', async () => {
    transaction.$queryRawUnsafe
      .mockReset()
      .mockResolvedValueOnce([{ rolname: 'role_proj_0123456789' }])
      .mockResolvedValueOnce([
        {
          id: userId,
          email: 'new@example.com',
          role: 'authenticated',
          metadata: {},
          is_verified: false,
          is_disabled: false,
          created_at: new Date('2026-02-01T00:00:00.000Z'),
          last_sign_in_at: null,
        },
      ]);

    const user = await service.createUser(projectId, ownerId, {
      email: ' New@Example.com ',
      password: 'a sufficiently long password',
    });

    expect(transaction.$queryRawUnsafe).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("VALUES ($1, $2, 'authenticated'"),
      'new@example.com',
      expect.stringMatching(/^\$argon2id\$/),
    );
    expect(user).toMatchObject({
      email: 'new@example.com',
      role: 'authenticated',
      disabled: false,
    });
    expect(prisma.projectUserAuthEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        projectId,
        userId,
        eventType: 'user.created',
      }),
    });
  });

  it('revokes sessions when disabling a user and records the change', async () => {
    transaction.$queryRawUnsafe
      .mockReset()
      .mockResolvedValueOnce([{ rolname: 'role_proj_0123456789' }])
      .mockResolvedValueOnce([
        {
          id: userId,
          email: 'person@example.com',
          role: 'authenticated',
          metadata: {},
          is_verified: false,
          is_disabled: true,
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          last_sign_in_at: null,
        },
      ]);

    const user = await service.updateUser(projectId, ownerId, userId, {
      disabled: true,
    });

    expect(user.disabled).toBe(true);
    expect(prisma.projectUserRefreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ projectId, userId }),
        data: { revokedAt: expect.any(Date) },
      }),
    );
    expect(prisma.projectUserAuthEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventType: 'user.updated',
        metadata: { disabled: true },
      }),
    });
  });

  it('returns project auth settings with signup enabled by default', async () => {
    prisma.projectAuthSettings.findUnique.mockResolvedValue(null);

    await expect(service.getSettings(projectId, ownerId)).resolves.toEqual({
      allowSignups: true,
      requireEmailVerification: true,
      updatedAt: null,
      userRole: 'authenticated',
    });
  });

  it('revokes a specific refresh session for the selected user', async () => {
    transaction.$queryRawUnsafe
      .mockReset()
      .mockResolvedValueOnce([{ rolname: 'role_proj_0123456789' }])
      .mockResolvedValueOnce([
        {
          id: userId,
          email: 'person@example.com',
          role: 'authenticated',
          metadata: {},
          is_verified: true,
          is_disabled: false,
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          last_sign_in_at: null,
        },
      ]);

    await expect(
      service.revokeSession(projectId, ownerId, userId, 'session-1'),
    ).resolves.toEqual({ revoked: true, id: 'session-1' });
    expect(prisma.projectUserRefreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session-1',
        projectId,
        userId,
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
