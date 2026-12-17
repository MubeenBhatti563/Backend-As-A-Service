import { randomBytes, randomUUID } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { JwtService } from '@nestjs/jwt';
import { hashToken } from '@baas/crypto-utils';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { ProjectUserTokenService } from '../../project-auth/project-user-token.service';
import type { ApiKeyContext } from '../api-key-context';
import { ApiKeyGuard } from './api-key.guard';
import { requirePostgresIntegrationDatabase } from '../../../common/utils/postgres-integration.util';

const enabled = process.env.RUN_POSTGRES_INTEGRATION_TESTS === '1';

(enabled ? describe : describe.skip)(
  'PostgreSQL API key guard integration',
  () => {
    let prisma: PrismaService;
    let guard: ApiKeyGuard;
    let ownerId: string;
    let projectId: string;
    let schemaName: string;

    beforeAll(async () => {
      requirePostgresIntegrationDatabase();

      prisma = new PrismaService();
      const owner = await prisma.platformUser.create({
        data: {
          fullName: 'Integration Test',
          email: `integration-${randomUUID()}@example.test`,
          passwordHash: 'not-used-by-integration-test',
        },
        select: { id: true },
      });
      ownerId = owner.id;
      schemaName = `it_${randomUUID().replaceAll('-', '')}`;
      const project = await prisma.project.create({
        data: {
          name: 'API key integration test',
          schemaName,
          deploymentRegion: 'local',
          ownerId,
        },
        select: { id: true },
      });
      projectId = project.id;

      const config = new ConfigService({
        PROJECT_AUTH_JWT_SECRET:
          'integration_project_auth_secret_at_least_32_chars',
        JWT_ACCESS_TOKEN_SECRET:
          'integration_platform_access_secret_at_least_32_chars',
      });
      guard = new ApiKeyGuard(
        prisma,
        new ProjectUserTokenService(new JwtService(), config),
      );
    });

    afterAll(async () => {
      if (!prisma) return;
      if (projectId) {
        await prisma.project.deleteMany({ where: { id: projectId } });
      }
      if (ownerId) {
        await prisma.platformUser.deleteMany({ where: { id: ownerId } });
      }
      await prisma.$disconnect();
    });

    async function createKey(
      prefix: 'pk' | 'sk',
      role: 'anon' | 'service',
      options: { revokedAt?: Date | null; expiresAt?: Date | null } = {},
    ) {
      const value = `${prefix}_live_${randomBytes(32).toString('hex')}`;
      const record = await prisma.apiKey.create({
        data: {
          projectId,
          name: 'Integration test key',
          keyHash: hashToken(value),
          keyPrefix: value.slice(0, 12),
          role,
          ...options,
        },
        select: { id: true },
      });
      return { value, id: record.id };
    }

    function createContext(
      key: string,
      params?: Record<string, unknown>,
      authorization?: string,
    ) {
      const request: {
        headers: Record<string, string>;
        params?: Record<string, unknown>;
        apiKeyContext?: ApiKeyContext;
      } = {
        headers: {
          'x-api-key': key,
          ...(authorization ? { authorization } : {}),
        },
        ...(params ? { params } : {}),
      };
      const context = new ExecutionContextHost(
        [request, {}, undefined],
        ApiKeyGuard,
        function integrationHandler() {},
      );
      context.setType('http');
      return { context, request };
    }

    it('sets the correct project and role context for persisted public and service keys', async () => {
      const anonKey = await createKey('pk', 'anon');
      const anonRequest = createContext(anonKey.value, { projectId });
      await expect(guard.canActivate(anonRequest.context)).resolves.toBe(true);
      expect(anonRequest.request.apiKeyContext).toMatchObject({
        projectId,
        schemaName,
        role: 'anon',
        apiKeyRole: 'anon',
        apiKeyId: anonKey.id,
      });

      const serviceKey = await createKey('sk', 'service');
      const serviceRequest = createContext(serviceKey.value);
      await expect(guard.canActivate(serviceRequest.context)).resolves.toBe(
        true,
      );
      expect(serviceRequest.request.apiKeyContext).toMatchObject({
        projectId,
        schemaName,
        role: 'service',
        apiKeyRole: 'service',
        apiKeyId: serviceKey.id,
      });
    });

    it('rejects project-mismatched, role-mismatched, revoked, and expired keys', async () => {
      const anonKey = await createKey('pk', 'anon');
      const mismatchRequest = createContext(anonKey.value, {
        projectId: randomUUID(),
      });
      await expect(guard.canActivate(mismatchRequest.context)).rejects.toThrow(
        UnauthorizedException,
      );

      const roleMismatch = await createKey('pk', 'service');
      await expect(
        guard.canActivate(createContext(roleMismatch.value).context),
      ).rejects.toThrow(UnauthorizedException);

      const revokedKey = await createKey('pk', 'anon', {
        revokedAt: new Date(),
      });
      await expect(
        guard.canActivate(createContext(revokedKey.value).context),
      ).rejects.toThrow(UnauthorizedException);

      const expiredKey = await createKey('sk', 'service', {
        expiresAt: new Date(Date.now() - 60_000),
      });
      await expect(
        guard.canActivate(createContext(expiredKey.value).context),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('does not allow service keys to authenticate project users', async () => {
      const serviceKey = await createKey('sk', 'service');
      const request = createContext(
        serviceKey.value,
        undefined,
        'Bearer token',
      );
      await expect(guard.canActivate(request.context)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  },
);
