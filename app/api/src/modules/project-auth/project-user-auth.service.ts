import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, ProjectUserAuthTokenType } from '@prisma/client';
import { hashToken, generateCryptoToken } from '@baas/crypto-utils';
import * as argon2 from 'argon2';
import { EmailService } from '../../infra/email/email.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { quoteSqlIdentifier } from '../../common/utils/tenant-database-role.util';
import { withTenantOwnerContext } from '../../common/utils/tenant-owner-context.util';
import type { ApiKeyContext } from '../project/api-key-context';
import { ProjectUserTokenService } from './project-user-token.service';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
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
    private readonly emailService: EmailService,
  ) {}

  async signup(
    context: ApiKeyContext,
    input: { email: string; password: string },
  ) {
    this.assertAnonKey(context);
    const settings = await this.prisma.projectAuthSettings.findUnique({
      where: { projectId: context.projectId },
      select: { allowSignups: true, requireEmailVerification: true },
    });
    if (settings?.allowSignups === false) {
      throw new ForbiddenException('Project signups are disabled');
    }
    const schema = quoteSqlIdentifier(context.schemaName);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });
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

      await this.recordAuthEvent(context.projectId, user.id, 'user.signed_up');
      if (settings?.requireEmailVerification !== false) {
        await this.sendProjectUserToken(
          context.projectId,
          user.id,
          user.email,
          ProjectUserAuthTokenType.EMAIL_VERIFICATION,
        );
        return {
          confirmationRequired: true,
          user: publicUser(user),
        };
      }

      const refresh = this.newRefreshToken();
      const response = await this.createTokenResponse(
        context,
        user,
        refresh.raw,
      );
      await this.persistRefreshToken(context, user.id, refresh);
      return { confirmationRequired: false, ...response };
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
      await this.recordAuthEvent(
        context.projectId,
        user?.id ?? null,
        'user.sign_in_failed',
        {
          reason: user?.is_disabled
            ? 'account_disabled'
            : 'invalid_credentials',
        },
      );
      throw new UnauthorizedException('Email or password is incorrect');
    }
    if (await this.requiresEmailVerification(context.projectId)) {
      if (!user.is_verified) {
        throw new ForbiddenException('Email address must be verified');
      }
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

  async resendVerification(context: ApiKeyContext, email: string) {
    this.assertAnonKey(context);
    if (!(await this.requiresEmailVerification(context.projectId))) {
      return this.genericRecoveryResponse();
    }

    const user = await this.findUserByEmail(context, email);
    if (user && !user.is_verified && !user.is_disabled) {
      await this.sendProjectUserToken(
        context.projectId,
        user.id,
        user.email,
        ProjectUserAuthTokenType.EMAIL_VERIFICATION,
      );
    }
    return this.genericRecoveryResponse();
  }

  async requestPasswordReset(context: ApiKeyContext, email: string) {
    this.assertAnonKey(context);
    const user = await this.findUserByEmail(context, email);
    if (user && !user.is_disabled) {
      await this.sendProjectUserToken(
        context.projectId,
        user.id,
        user.email,
        ProjectUserAuthTokenType.PASSWORD_RESET,
      );
    }
    return this.genericRecoveryResponse();
  }

  async verifyEmail(projectId: string, rawToken: string) {
    const project = await this.getActiveProject(projectId);
    const token = await this.findValidAuthToken(
      projectId,
      rawToken,
      ProjectUserAuthTokenType.EMAIL_VERIFICATION,
    );
    const consumed = await this.consumeAuthToken(token.id);
    if (!consumed) {
      throw new BadRequestException('Invalid or expired verification link');
    }

    const schema = quoteSqlIdentifier(project.schemaName);
    const updated = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$executeRawUnsafe(
          `UPDATE ${schema}."users"
           SET is_verified = TRUE, updated_at = NOW()
           WHERE id = $1::uuid`,
          token.userId,
        ),
    );
    if (updated !== 1) {
      throw new BadRequestException('Invalid or expired verification link');
    }
    await this.recordAuthEvent(projectId, token.userId, 'user.email_verified');
    return { verified: true };
  }

  async resetPassword(projectId: string, rawToken: string, password: string) {
    const project = await this.getActiveProject(projectId);
    const token = await this.findValidAuthToken(
      projectId,
      rawToken,
      ProjectUserAuthTokenType.PASSWORD_RESET,
    );
    const schema = quoteSqlIdentifier(project.schemaName);
    const existing = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT id::text AS id FROM ${schema}."users"
           WHERE id = $1::uuid LIMIT 1`,
          token.userId,
        ),
    );
    if (!existing[0]) {
      throw new BadRequestException('Invalid or expired password reset link');
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    const now = new Date();
    const consumed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.projectUserAuthToken.updateMany({
        where: {
          id: token.id,
          tokenHash: hashToken(rawToken),
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });
      if (result.count !== 1) return false;
      await tx.projectUserRefreshToken.updateMany({
        where: {
          projectId,
          userId: token.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
      return true;
    });
    if (!consumed) {
      throw new BadRequestException('Invalid or expired password reset link');
    }

    const updated = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$executeRawUnsafe(
          `UPDATE ${schema}."users"
           SET password_hash = $1, updated_at = NOW()
           WHERE id = $2::uuid`,
          passwordHash,
          token.userId,
        ),
    );
    if (updated !== 1) {
      throw new BadRequestException('Invalid or expired password reset link');
    }
    await this.recordAuthEvent(projectId, token.userId, 'user.password_reset');
    return { passwordReset: true };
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
    if (
      !users[0].is_verified &&
      (await this.requiresEmailVerification(context.projectId))
    ) {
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
    if (
      rows[0].is_disabled ||
      (!rows[0].is_verified &&
        (await this.requiresEmailVerification(context.projectId)))
    ) {
      throw new UnauthorizedException('Project user is not authorized');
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

  private async requiresEmailVerification(projectId: string) {
    const settings = await this.prisma.projectAuthSettings.findUnique({
      where: { projectId },
      select: { requireEmailVerification: true },
    });
    return settings?.requireEmailVerification !== false;
  }

  private async findUserByEmail(context: ApiKeyContext, email: string) {
    const schema = quoteSqlIdentifier(context.schemaName);
    const rows = await withTenantOwnerContext(
      this.prisma,
      context.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<
          Array<
            Pick<TenantUser, 'id' | 'email' | 'is_verified' | 'is_disabled'>
          >
        >(
          `SELECT id::text AS id, email, is_verified, is_disabled
           FROM ${schema}."users"
           WHERE lower(email) = $1
           LIMIT 1`,
          email.trim().toLowerCase(),
        ),
    );
    return rows[0];
  }

  private async sendProjectUserToken(
    projectId: string,
    userId: string,
    email: string,
    type: ProjectUserAuthTokenType,
  ) {
    const rawToken = generateCryptoToken(32);
    const expiresAt = new Date(
      Date.now() +
        (type === ProjectUserAuthTokenType.EMAIL_VERIFICATION
          ? EMAIL_VERIFICATION_TTL_MS
          : PASSWORD_RESET_TTL_MS),
    );
    await this.prisma.$transaction(async (tx) => {
      await tx.projectUserAuthToken.deleteMany({
        where: { projectId, userId, type, consumedAt: null },
      });
      await tx.projectUserAuthToken.create({
        data: {
          projectId,
          userId,
          type,
          tokenHash: hashToken(rawToken),
          expiresAt,
        },
      });
    });

    if (type === ProjectUserAuthTokenType.EMAIL_VERIFICATION) {
      await this.emailService.sendVerificationLink(email, rawToken, projectId);
      await this.recordAuthEvent(projectId, userId, 'user.verification_sent');
    } else {
      await this.emailService.sendPasswordResetLink(email, rawToken, projectId);
      await this.recordAuthEvent(
        projectId,
        userId,
        'user.password_reset_requested',
      );
    }
  }

  private async findValidAuthToken(
    projectId: string,
    rawToken: string,
    type: ProjectUserAuthTokenType,
  ) {
    const token = await this.prisma.projectUserAuthToken.findFirst({
      where: {
        projectId,
        tokenHash: hashToken(rawToken),
        type,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true, userId: true },
    });
    if (!token) {
      throw new BadRequestException('Invalid or expired authentication link');
    }
    return token;
  }

  private async consumeAuthToken(id: string) {
    const result = await this.prisma.projectUserAuthToken.updateMany({
      where: { id, consumedAt: null, expiresAt: { gt: new Date() } },
      data: { consumedAt: new Date() },
    });
    return result.count === 1;
  }

  private async getActiveProject(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, schemaName: true, status: true },
    });
    if (!project) {
      throw new BadRequestException('Invalid or expired authentication link');
    }
    if (project.status !== 'ACTIVE') {
      throw new ServiceUnavailableException(
        'Project database is not active and cannot serve authentication data',
      );
    }
    return project;
  }

  private genericRecoveryResponse() {
    return {
      message: 'If an account exists for that email, a message is on its way.',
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
    metadata?: Record<string, string | boolean>,
  ) {
    return this.prisma.projectUserAuthEvent.create({
      data: {
        projectId,
        userId,
        eventType,
        ...(metadata ? { metadata } : {}),
      },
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
