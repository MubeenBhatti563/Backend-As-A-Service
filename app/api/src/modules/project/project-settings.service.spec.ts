import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import type { S3ObjectStore } from '../../infra/storage/s3-object.store';
import { ProjectSettingsService } from './project-settings.service';

describe('ProjectSettingsService', () => {
  let service: ProjectSettingsService;

  const mockTx = {
    project: { update: jest.fn() },
    apiKey: { create: jest.fn(), updateMany: jest.fn() },
    activityLog: { create: jest.fn() },
  };

  const prisma = {
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    $queryRawUnsafe: jest.fn(),
    $executeRawUnsafe: jest.fn(),
    project: {
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    apiKey: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    projectEnvVar: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    storageObject: {
      findMany: jest.fn(),
    },
    projectUsage: {
      updateMany: jest.fn(),
    },
  };

  const config = {
    get: jest.fn((key: string) => {
      if (key === 'SESSION_SECRET')
        return 'test-session-secret-at-least-32-chars';
      if (key === 'PORT') return '3000';
      return undefined;
    }),
  } as unknown as ConfigService;

  const objectStore = {
    delete: jest.fn().mockResolvedValue(undefined),
  } as unknown as S3ObjectStore;

  const ownedProject = {
    id: 'project-1',
    name: 'my-app',
    description: 'Test project',
    deploymentRegion: 'us-east-1',
    status: 'ACTIVE' as const,
    schemaName: 'proj_abc',
    ownerId: 'user-1',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.project.findFirst.mockResolvedValue(ownedProject);
    prisma.$transaction.mockImplementation(async (cb) => cb(mockTx));
    service = new ProjectSettingsService(
      prisma as unknown as PrismaService,
      config,
      objectStore,
    );
  });

  it('rejects access when the caller does not own the project', async () => {
    prisma.project.findFirst.mockResolvedValue(null);
    await expect(
      service.getSettings('project-1', 'other-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns settings with masked secret env vars and active API keys', async () => {
    const updatedAt = new Date('2026-12-02T00:00:00.000Z');
    prisma.apiKey.findMany.mockResolvedValue([
      {
        id: 'key-1',
        name: 'Default publishable key',
        role: 'anon',
        keyPrefix: 'pk_live_1234',
        status: 'ACTIVE',
        lastUsedAt: null,
        revokedAt: null,
        expiresAt: null,
        createdAt: updatedAt,
      },
    ]);
    prisma.projectEnvVar.findMany.mockResolvedValue([
      {
        id: 'env-1',
        name: 'PUBLIC_URL',
        value: 'https://example.com',
        isSecret: false,
        updatedAt,
      },
      {
        id: 'env-2',
        name: 'STRIPE_KEY',
        value: 'aa:bb:cc',
        isSecret: true,
        updatedAt,
      },
    ]);

    const res = await service.getSettings('project-1', 'user-1');

    expect(res.endpointUrl).toBe(
      'http://localhost:3000/api/v1/client/project-1',
    );
    expect(res.apiKeys[0]?.maskedKey).toMatch(/^pk_live_1234/);
    expect(res.envVars).toEqual([
      {
        id: 'env-1',
        name: 'PUBLIC_URL',
        value: 'https://example.com',
        visibility: 'Public',
        updatedAt: updatedAt.toISOString(),
      },
      {
        id: 'env-2',
        name: 'STRIPE_KEY',
        value: '••••••••••••',
        visibility: 'Secret',
        updatedAt: updatedAt.toISOString(),
      },
    ]);
  });

  it('regenerates anon and service keys while revoking old active keys', async () => {
    const now = new Date();
    mockTx.apiKey.updateMany.mockResolvedValue({ count: 2 });
    mockTx.apiKey.create
      .mockResolvedValueOnce({
        id: 'new-anon',
        name: 'Default publishable key',
        role: 'anon',
        keyPrefix: 'pk_live_abcd',
        status: 'ACTIVE',
        lastUsedAt: null,
        revokedAt: null,
        expiresAt: null,
        createdAt: now,
      })
      .mockResolvedValueOnce({
        id: 'new-svc',
        name: 'Default secret key',
        role: 'service',
        keyPrefix: 'sk_live_wxyz',
        status: 'ACTIVE',
        lastUsedAt: null,
        revokedAt: null,
        expiresAt: null,
        createdAt: now,
      });

    const result = await service.regenerateApiKeys('project-1', 'user-1');

    expect(result.anon).toMatch(/^pk_live_/);
    expect(result.service).toMatch(/^sk_live_/);
    expect(mockTx.apiKey.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: 'project-1', revokedAt: null },
      }),
    );
    expect(mockTx.activityLog.create).toHaveBeenCalledTimes(2);
  });

  it('encrypts secret env vars at rest and rejects duplicates', async () => {
    const updatedAt = new Date();
    prisma.projectEnvVar.create.mockImplementationOnce(
      ({
        data,
      }: {
        data: { name: string; value: string; isSecret: boolean };
      }) => Promise.resolve({ id: 'env-1', ...data, updatedAt }),
    );

    const created = await service.createEnvVar('project-1', 'user-1', {
      name: 'API_SECRET',
      value: 'super-secret-value',
      visibility: 'Secret',
    });

    const persistedArg = prisma.projectEnvVar.create.mock.calls[0]?.[0]?.data;
    expect(persistedArg.value).not.toBe('super-secret-value');
    expect(persistedArg.value.split(':')).toHaveLength(3);
    expect(created.value).toBe('••••••••••••');

    prisma.projectEnvVar.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.10.0',
      }),
    );
    await expect(
      service.createEnvVar('project-1', 'user-1', {
        name: 'API_SECRET',
        value: 'x',
        visibility: 'Public',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cleans up storage objects, schema, role, and project record on delete', async () => {
    prisma.storageObject.findMany.mockResolvedValue([
      { objectKey: 'project-1/bucket-1/file-1' },
    ]);
    prisma.$queryRawUnsafe
      .mockResolvedValueOnce([{ rolname: 'role_proj_abc', rolsuper: false }])
      .mockResolvedValueOnce([{ exists: true }])
      .mockResolvedValueOnce([{ exists: true }]);

    const res = await service.deleteProject('project-1', 'user-1');

    expect(objectStore.delete).toHaveBeenCalledWith(
      'project-1/bucket-1/file-1',
    );
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
      'DROP SCHEMA IF EXISTS "proj_abc" CASCADE',
    );
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
      'DROP ROLE IF EXISTS "role_proj_abc"',
    );
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
      'DROP ROLE IF EXISTS "anon_proj_abc"',
    );
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
      'DROP ROLE IF EXISTS "service_proj_abc"',
    );
    expect(prisma.project.delete).toHaveBeenCalledWith({
      where: { id: 'project-1' },
    });
    expect(res).toEqual({ deleted: true, id: 'project-1' });
  });
});
