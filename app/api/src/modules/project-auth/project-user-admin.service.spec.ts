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
});
