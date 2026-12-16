import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { hashToken } from '@baas/crypto-utils';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { withTenantOwnerContext } from '../../../common/utils/tenant-owner-context.util';
import { quoteSqlIdentifier } from '../../../common/utils/tenant-database-role.util';
import type { ApiKeyContext } from '../api-key-context';
import { ProjectUserTokenService } from '../../project-auth/project-user-token.service';

const API_KEY_PATTERN = /^(pk|sk)_live_[a-f0-9]{64}$/;
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectUserTokens: ProjectUserTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<FastifyRequest & { apiKeyContext?: ApiKeyContext }>();
    const keyHeader = request.headers['x-api-key'];
    if (typeof keyHeader !== 'string' || !API_KEY_PATTERN.test(keyHeader)) {
      throw new UnauthorizedException('Invalid API key');
    }

    const key = await this.prisma.apiKey.findUnique({
      where: { keyHash: hashToken(keyHeader) },
      select: {
        id: true,
        projectId: true,
        role: true,
        status: true,
        revokedAt: true,
        expiresAt: true,
        lastUsedAt: true,
        project: {
          select: {
            id: true,
            schemaName: true,
            status: true,
          },
        },
      },
    });

    const expectedRole = keyHeader.startsWith('pk_') ? 'anon' : 'service';
    const now = new Date();
    if (
      !key ||
      key.revokedAt !== null ||
      key.status !== 'ACTIVE' ||
      key.role !== expectedRole ||
      (key.expiresAt !== null && key.expiresAt <= now)
    ) {
      throw new UnauthorizedException('Invalid API key');
    }

    const params = request.params;
    if (
      params &&
      typeof params === 'object' &&
      'projectId' in params &&
      typeof params.projectId === 'string' &&
      params.projectId !== key.project.id
    ) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (key.project.status !== 'ACTIVE') {
      throw new ServiceUnavailableException(
        'Project is not active and cannot serve API requests',
      );
    }

    let userId: string | undefined;
    let role: ApiKeyContext['role'] = key.role;
    const authorization = request.headers.authorization;
    if (authorization !== undefined) {
      if (key.role !== 'anon') {
        throw new UnauthorizedException(
          'Project-user access tokens require an anon API key',
        );
      }
      const match = /^Bearer ([^\s]+)$/i.exec(authorization);
      if (!match?.[1]) {
        throw new UnauthorizedException('Invalid project-user access token');
      }
      const claims = await this.projectUserTokens.verifyAccessToken(
        match[1],
        key.project.id,
      );
      const users = await withTenantOwnerContext(
        this.prisma,
        key.project.schemaName,
        (tx) =>
          tx.$queryRawUnsafe<Array<{ id: string }>>(
            `SELECT id::text AS id
             FROM ${quoteSqlIdentifier(key.project.schemaName)}."users"
             WHERE id = $1::uuid AND is_disabled = FALSE
             LIMIT 1`,
            claims.sub,
          ),
      );
      if (!users[0]) {
        throw new UnauthorizedException('Project user is unavailable');
      }
      userId = claims.sub;
      role = 'authenticated';
    }

    if (
      key.lastUsedAt === null ||
      now.getTime() - key.lastUsedAt.getTime() >= LAST_USED_UPDATE_INTERVAL_MS
    ) {
      await this.prisma.apiKey.updateMany({
        where: {
          id: key.id,
          status: 'ACTIVE',
          revokedAt: null,
        },
        data: { lastUsedAt: now },
      });
    }

    request.apiKeyContext = {
      projectId: key.project.id,
      schemaName: key.project.schemaName,
      role,
      apiKeyId: key.id,
      apiKeyRole: key.role,
      ...(userId ? { userId } : {}),
    };

    return true;
  }
}
