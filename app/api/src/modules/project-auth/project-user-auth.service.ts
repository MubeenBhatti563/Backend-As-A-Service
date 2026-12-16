import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hashToken, generateCryptoToken } from '@baas/crypto-utils';
import * as argon2 from 'argon2';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { quoteSqlIdentifier } from '../../common/utils/tenant-database-role.util';
import { withTenantOwnerContext } from '../../common/utils/tenant-owner-context.util';
import type { ApiKeyContext } from '../project/api-key-context';
import { ProjectUserTokenService } from './project-user-token.service';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$RdescudvJCsgqlfresaAcw';
interface TenantUser {
  id: string;
  email: string;
  role: string;
  metadata: Record<string, unknown>;
  is_verified: boolean;
  is_disabled: boolean;
  created_at: Date;
  password_hash?: string | null;
}

function publicUser(user: TenantUser) {
  return {
    id: user.id,
    email: user.email,
    role: 'authenticated' as const,
    metadata: user.metadata ?? {},
    emailVerified: Boolean(user.is_verified),
    disabled: Boolean(user.is_disabled),
    createdAt: new Date(user.created_at).toISOString(),
  };
}

function postgresCode(error: unknown): string | undefined {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2010' &&
    typeof error.meta?.code === 'string'
  ) {
    return error.meta.code;
  }
  return undefined;
}

@Injectable()
export class ProjectUserAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: ProjectUserTokenService,
  ) {}

  async signup(
    context: ApiKeyContext,
    input: { email: string; password: string },
  ) {
    this.assertAnonKey(context);
    const settings = await this.prisma.projectAuthSettings.findUnique({
      where: { projectId: context.projectId },
      select: { allowSignups: true },
    });
    if (settings?.allowSignups === false) {
      throw new ForbiddenException('Project signups are disabled');
    }
    const schema = quoteSqlIdentifier(context.schemaName);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });
    const refresh = this.newRefreshToken();

    try {
      const user = await withTenantOwnerContext(
        this.prisma,
        context.schemaName,
        async (tx) => {
          const rows = await tx.$queryRawUnsafe<TenantUser[]>(
            `INSERT INTO ${schema}."users"
             ("email", "password_hash", "role", "metadata")
           VALUES ($1, $2, 'authenticated', '{}'::jsonb)
           RETURNING id::text AS id, email, role, metadata, is_verified,
                     is_disabled, created_at`,
            email,
            passwordHash,
          );
          if (!rows[0]) throw new Error('Project user insert returned no row');
          return rows[0];
        },
      );

      const response = await this.createTokenResponse(
        context,
        user,
        refresh.raw,
      );
      await this.persistRefreshToken(context, user.id, refresh);
      await this.recordAuthEvent(context.projectId, user.id, 'user.signed_up');
      return response;
    } catch (error) {
      if (postgresCode(error) === '23505') {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async signin(
    context: ApiKeyContext,
    input: { email: string; password: string },
  ) {
    this.assertAnonKey(context);
    const schema = quoteSqlIdentifier(context.schemaName);
    const rows = await withTenantOwnerContext(
      this.prisma,
      context.schemaName,
      async (tx) =>
        tx.$queryRawUnsafe<TenantUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified, is_disabled, created_at,
                password_hash
         FROM ${schema}."users"
         WHERE lower(email) = $1
         LIMIT 1`,
          input.email.trim().toLowerCase(),
        ),
    );
    const user = rows[0];
    const valid = await this.verifyPassword(
      input.password,
      user?.password_hash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || user.is_disabled || !user.password_hash || !valid) {
      throw new UnauthorizedException('Email or password is incorrect');
    }

    const refresh = this.newRefreshToken();
    await withTenantOwnerContext(
      this.prisma,
      context.schemaName,
      async (tx) => {
        await tx.$executeRawUnsafe(
          `UPDATE ${schema}."users"
         SET last_sign_in_at = NOW()
         WHERE id = $1::uuid`,
          user.id,
        );
      },
    );
    const response = await this.createTokenResponse(context, user, refresh.raw);
    await this.persistRefreshToken(context, user.id, refresh);
    await this.recordAuthEvent(context.projectId, user.id, 'user.signed_in');
    return response;
  }

  async refresh(context: ApiKeyContext, rawRefreshToken: string) {
    this.assertAnonKey(context);
    const now = new Date();
    const oldHash = hashToken(rawRefreshToken);
    const refresh = this.newRefreshToken();
    const schema = quoteSqlIdentifier(context.schemaName);

    const old = await this.prisma.projectUserRefreshToken.findFirst({
      where: {
        projectId: context.projectId,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });
    if (!old) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const users = await withTenantOwnerContext(
      this.prisma,
      context.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<TenantUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified,
                  is_disabled, created_at
         FROM ${schema}."users"
         WHERE id = $1::uuid
         LIMIT 1`,
          old.userId,
        ),
    );
    if (!users[0] || users[0].is_disabled) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const response = await this.createTokenResponse(
      context,
      users[0],
      refresh.raw,
    );
    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.projectUserRefreshToken.updateMany({
        where: {
          id: old.id,
          projectId: context.projectId,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });
      if (revoked.count !== 1) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }
      await tx.projectUserRefreshToken.create({
        data: {
          projectId: context.projectId,
          userId: old.userId,
          tokenHash: refresh.tokenHash,
          expiresAt: refresh.expiresAt,
        },
      });
    });

    await this.recordAuthEvent(
      context.projectId,
      old.userId,
      'session.refreshed',
    );
    return response;
  }

  async logout(context: ApiKeyContext, rawRefreshToken: string) {
    this.assertAnonKey(context);
    const token = await this.prisma.projectUserRefreshToken.findFirst({
      where: {
        projectId: context.projectId,
        tokenHash: hashToken(rawRefreshToken),
        revokedAt: null,
      },
      select: { userId: true },
    });
    const result = await this.prisma.projectUserRefreshToken.updateMany({
      where: {
        projectId: context.projectId,
        tokenHash: hashToken(rawRefreshToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    if (result.count > 0) {
      await this.recordAuthEvent(
        context.projectId,
        token?.userId ?? null,
        'session.signed_out',
      );
    }
    return { loggedOut: true };
  }

  async getCurrentUser(context: ApiKeyContext) {
    if (context.role !== 'authenticated' || !context.userId) {
      throw new UnauthorizedException(
        'A valid project-user access token is required',
      );
    }
    const schema = quoteSqlIdentifier(context.schemaName);
    const rows = await withTenantOwnerContext(
      this.prisma,
      context.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<TenantUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified,
                  is_disabled, created_at
         FROM ${schema}."users"
         WHERE id = $1::uuid
         LIMIT 1`,
          context.userId,
        ),
    );
    if (!rows[0]) {
      throw new UnauthorizedException('Project user no longer exists');
    }
    return publicUser(rows[0]);
  }

  private assertAnonKey(context: ApiKeyContext) {
    if (context.apiKeyRole === 'service' || context.role === 'service') {
      throw new UnauthorizedException(
        'Project user authentication requires an anon API key',
      );
    }
  }

  private newRefreshToken() {
    const raw = generateCryptoToken(32);
    return {
      raw,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    };
  }

  private persistRefreshToken(
    context: ApiKeyContext,
    userId: string,
    token: ReturnType<ProjectUserAuthService['newRefreshToken']>,
  ) {
    return this.prisma.projectUserRefreshToken.create({
      data: {
        projectId: context.projectId,
        userId,
        tokenHash: token.tokenHash,
        expiresAt: token.expiresAt,
      },
    });
  }

  private recordAuthEvent(
    projectId: string,
    userId: string | null,
    eventType: string,
  ) {
    return this.prisma.projectUserAuthEvent.create({
      data: { projectId, userId, eventType },
    });
  }

  private async createTokenResponse(
    context: ApiKeyContext,
    user: TenantUser,
    refreshToken: string,
  ) {
    const accessToken = await this.tokenService.issueAccessToken(
      context.projectId,
      user.id,
    );
    return {
      accessToken,
      tokenType: 'Bearer' as const,
      expiresIn: 900,
      refreshToken,
      user: publicUser(user),
    };
  }

  private async verifyPassword(
    password: string,
    hash: string,
  ): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
