import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { hashToken } from '@baas/crypto-utils';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { ProjectUserTokenService } from '../../project-auth/project-user-token.service';
import { ApiKeyGuard } from './api-key.guard';

describe('ApiKeyGuard', () => {
  const rawKey = `pk_live_${'a'.repeat(64)}`;
  const prisma = {
    apiKey: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const tenantTransaction = {
    $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    $queryRawUnsafe: jest.fn(),
  };
  const projectUserTokens = {
    verifyAccessToken: jest.fn(),
  };
  let guard: ApiKeyGuard;

  const createContext = (
    headers: Record<string, unknown>,
    params?: Record<string, unknown>,
  ) => {
    const request: {
      headers: Record<string, unknown>;
      params?: Record<string, unknown>;
      apiKeyContext?: unknown;
    } = { headers, params };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext;
    return { context, request };
  };

  const validKeyRecord = (overrides: Record<string, unknown> = {}) => ({
    id: 'key-1',
    projectId: 'project-1',
    role: 'anon',
    status: 'ACTIVE',
    revokedAt: null,
    expiresAt: null,
    lastUsedAt: null,
    project: {
      id: 'project-1',
      schemaName: 'proj_0123456789abcdef01234567',
      status: 'ACTIVE',
    },
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.apiKey.findUnique.mockResolvedValue(validKeyRecord());
    prisma.apiKey.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof tenantTransaction) => Promise<unknown>) =>
        callback(tenantTransaction),
    );
    tenantTransaction.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_0123456789' }]);
      }
      return Promise.resolve([{ id: 'c0a80101-0000-4000-8000-000000000001' }]);
    });
    projectUserTokens.verifyAccessToken.mockResolvedValue({
      sub: 'c0a80101-0000-4000-8000-000000000001',
      role: 'authenticated',
    });
    guard = new ApiKeyGuard(
      prisma as unknown as PrismaService,
      projectUserTokens as unknown as ProjectUserTokenService,
    );
  });

  it('rejects missing and malformed key headers without a database lookup', async () => {
    const { context: missing } = createContext({});
    const { context: malformed } = createContext({
      'x-api-key': 'pk_live_not-a-valid-key',
    });

    await expect(guard.canActivate(missing)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(guard.canActivate(malformed)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.apiKey.findUnique).not.toHaveBeenCalled();
  });

  it('hashes the key, updates last-used time, and attaches project context', async () => {
    const { context, request } = createContext({ 'x-api-key': rawKey });

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(prisma.apiKey.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { keyHash: hashToken(rawKey) },
      }),
    );
    expect(prisma.apiKey.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'key-1', status: 'ACTIVE', revokedAt: null },
        data: { lastUsedAt: expect.any(Date) },
      }),
    );
    expect(request.apiKeyContext).toEqual({
      projectId: 'project-1',
      schemaName: 'proj_0123456789abcdef01234567',
      role: 'anon',
      apiKeyId: 'key-1',
      apiKeyRole: 'anon',
    });
  });

  it('uses verified project-user identity for authenticated RLS requests', async () => {
    const userId = 'c0a80101-0000-4000-8000-000000000001';
    const { context, request } = createContext(
      { 'x-api-key': rawKey, authorization: 'Bearer signed-project-token' },
      { projectId: 'project-1' },
    );
    projectUserTokens.verifyAccessToken.mockResolvedValueOnce({
      sub: userId,
      role: 'authenticated',
      type: 'project-access',
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(projectUserTokens.verifyAccessToken).toHaveBeenCalledWith(
      'signed-project-token',
      'project-1',
    );
    expect(request.apiKeyContext).toMatchObject({
      projectId: 'project-1',
      role: 'authenticated',
      apiKeyRole: 'anon',
      userId,
    });
    expect(tenantTransaction.$queryRawUnsafe).toHaveBeenLastCalledWith(
      expect.stringContaining('is_disabled = FALSE'),
      userId,
    );
  });

  it('rejects access tokens whose project user has been disabled', async () => {
    tenantTransaction.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_0123456789' }]);
      }
      return Promise.resolve([]);
    });
    const { context } = createContext({
      'x-api-key': rawKey,
      authorization: 'Bearer signed-project-token',
    });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it('rejects malformed or invalid bearer tokens instead of silently falling back to anon', async () => {
    const { context } = createContext({
      'x-api-key': rawKey,
      authorization: 'Bearer invalid-token',
    });
    projectUserTokens.verifyAccessToken.mockRejectedValueOnce(
      new UnauthorizedException(),
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it('does not write last-used time for a key used within the previous minute', async () => {
    prisma.apiKey.findUnique.mockResolvedValue(
      validKeyRecord({ lastUsedAt: new Date() }),
    );
    const { context } = createContext({ 'x-api-key': rawKey });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a project path that does not match the API key project', async () => {
    const { context } = createContext(
      { 'x-api-key': rawKey },
      { projectId: 'another-project' },
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['revoked', { revokedAt: new Date() }],
    ['inactive', { status: 'PAUSED' }],
    ['expired', { expiresAt: new Date(Date.now() - 1_000) }],
    ['wrong role prefix', { role: 'service' }],
  ])('rejects a %s key', async (_label, overrides) => {
    prisma.apiKey.findUnique.mockResolvedValue(validKeyRecord(overrides));
    const { context } = createContext({ 'x-api-key': rawKey });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it.each(['PAUSED', 'PENDING'])(
    'returns 503 when the project is %s',
    async (status) => {
      prisma.apiKey.findUnique.mockResolvedValue(
        validKeyRecord({
          project: {
            id: 'project-1',
            schemaName: 'proj_0123456789abcdef01234567',
            status,
          },
        }),
      );
      const { context } = createContext({ 'x-api-key': rawKey });

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
    },
  );
});
