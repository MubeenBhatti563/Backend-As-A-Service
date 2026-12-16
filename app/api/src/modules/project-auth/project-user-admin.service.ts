import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { withTenantOwnerContext } from '../../common/utils/tenant-owner-context.util';
import { quoteSqlIdentifier } from '../../common/utils/tenant-database-role.util';
import type {
  ProjectUserAdminCreateDto,
  ProjectUserAdminListQueryDto,
  ProjectUserAdminUpdateDto,
  ProjectUserAuthEventQueryDto,
  ProjectUserAuthSettingsDto,
} from './dto/project-user-admin.dto';

interface TenantAuthUser {
  id: string;
  email: string;
  role: string;
  metadata: Record<string, unknown> | null;
  is_verified: boolean;
  is_disabled: boolean;
  created_at: Date;
  last_sign_in_at: Date | null;
}

function presentUser(user: TenantAuthUser) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    metadata: user.metadata ?? {},
    emailVerified: user.is_verified,
    disabled: user.is_disabled,
    createdAt: user.created_at.toISOString(),
    lastSignInAt: user.last_sign_in_at?.toISOString() ?? null,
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
export class ProjectUserAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(
    projectId: string,
    ownerId: string,
    query: ProjectUserAdminListQueryDto,
  ) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const search = query.q?.trim() || null;

    return withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      async (tx) => {
        const [stats] = await tx.$queryRawUnsafe<
          Array<{ total: string; verified: string; disabled: string }>
        >(
          `SELECT
             COUNT(*)::text AS total,
             COUNT(*) FILTER (WHERE is_verified)::text AS verified,
             COUNT(*) FILTER (WHERE is_disabled)::text AS disabled
           FROM ${schema}."users"`,
        );
        const users = await tx.$queryRawUnsafe<TenantAuthUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified, is_disabled,
                  created_at, last_sign_in_at
           FROM ${schema}."users"
           WHERE ($1::text IS NULL OR email ILIKE '%' || $1 || '%' OR id::text ILIKE '%' || $1 || '%')
           ORDER BY created_at DESC, id DESC
           LIMIT $2 OFFSET $3`,
          search,
          query.limit,
          query.offset,
        );

        return {
          items: users.map(presentUser),
          total: Number(stats?.total ?? 0),
          verifiedCount: Number(stats?.verified ?? 0),
          disabledCount: Number(stats?.disabled ?? 0),
          limit: query.limit,
          offset: query.offset,
        };
      },
    );
  }

  async getUser(projectId: string, ownerId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const users = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<TenantAuthUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified, is_disabled,
                  created_at, last_sign_in_at
           FROM ${schema}."users"
           WHERE id = $1::uuid
           LIMIT 1`,
          userId,
        ),
    );

    if (!users[0]) {
      throw new NotFoundException('Project user not found');
    }
    return presentUser(users[0]);
  }

  async createUser(
    projectId: string,
    ownerId: string,
    input: ProjectUserAdminCreateDto,
  ) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    try {
      const users = await withTenantOwnerContext(
        this.prisma,
        project.schemaName,
        (tx) =>
          tx.$queryRawUnsafe<TenantAuthUser[]>(
            `INSERT INTO ${schema}."users"
               (email, password_hash, role, metadata, is_verified)
             VALUES ($1, $2, 'authenticated', '{}'::jsonb, TRUE)
             RETURNING id::text AS id, email, role, metadata, is_verified,
                       is_disabled, created_at, last_sign_in_at`,
            email,
            passwordHash,
          ),
      );
      if (!users[0]) {
        throw new Error('Project user insert returned no row');
      }
      await this.recordEvent(projectId, users[0].id, 'user.created');
      return presentUser(users[0]);
    } catch (error) {
      if (postgresCode(error) === '23505') {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async updateUser(
    projectId: string,
    ownerId: string,
    userId: string,
    input: ProjectUserAdminUpdateDto,
  ) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const fields: string[] = [];
    const values: unknown[] = [];

    if (input.emailVerified !== undefined) {
      values.push(input.emailVerified);
      fields.push(`is_verified = $${values.length}`);
    }
    if (input.disabled !== undefined) {
      values.push(input.disabled);
      fields.push(`is_disabled = $${values.length}`);
    }
    values.push(userId);

    const users = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<TenantAuthUser[]>(
          `UPDATE ${schema}."users"
           SET ${fields.join(', ')}, updated_at = NOW()
           WHERE id = $${values.length}::uuid
           RETURNING id::text AS id, email, role, metadata, is_verified,
                     is_disabled, created_at, last_sign_in_at`,
          ...values,
        ),
    );
    if (!users[0]) {
      throw new NotFoundException('Project user not found');
    }

    if (input.emailVerified === true) {
      await this.prisma.projectUserAuthToken.deleteMany({
        where: {
          projectId,
          userId,
          type: 'EMAIL_VERIFICATION',
          consumedAt: null,
        },
      });
    }
    if (input.disabled === true) {
      await this.revokeAllUserSessions(projectId, userId);
    }
    await this.recordEvent(projectId, userId, 'user.updated', {
      ...(input.emailVerified !== undefined
        ? { emailVerified: input.emailVerified }
        : {}),
      ...(input.disabled !== undefined ? { disabled: input.disabled } : {}),
    });
    return presentUser(users[0]);
  }

  async deleteUser(projectId: string, ownerId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const users = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<Array<{ id: string }>>(
          `DELETE FROM ${schema}."users"
           WHERE id = $1::uuid
           RETURNING id::text AS id`,
          userId,
        ),
    );
    if (!users[0]) {
      throw new NotFoundException('Project user not found');
    }
    await this.prisma.projectUserAuthToken.deleteMany({
      where: { projectId, userId },
    });
    await this.revokeAllUserSessions(projectId, userId);
    await this.recordEvent(projectId, userId, 'user.deleted');
    return { deleted: true, id: userId };
  }

  async resetPassword(
    projectId: string,
    ownerId: string,
    userId: string,
    password: string,
  ) {
    const project = await this.getOwnedProject(projectId, ownerId);
    const schema = quoteSqlIdentifier(project.schemaName);
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    const users = await withTenantOwnerContext(
      this.prisma,
      project.schemaName,
      (tx) =>
        tx.$queryRawUnsafe<Array<{ id: string }>>(
          `UPDATE ${schema}."users"
           SET password_hash = $1, updated_at = NOW()
           WHERE id = $2::uuid
           RETURNING id::text AS id`,
          passwordHash,
          userId,
        ),
    );
    if (!users[0]) {
      throw new NotFoundException('Project user not found');
    }
    await this.prisma.projectUserAuthToken.deleteMany({
      where: {
        projectId,
        userId,
        type: 'PASSWORD_RESET',
        consumedAt: null,
      },
    });
    await this.revokeAllUserSessions(projectId, userId);
    await this.recordEvent(projectId, userId, 'user.password_reset');
    return { updated: true, id: userId };
  }

  async getSessions(projectId: string, ownerId: string, userId: string) {
    await this.getUser(projectId, ownerId, userId);
    const now = new Date();
    const sessions = await this.prisma.projectUserRefreshToken.findMany({
      where: { projectId, userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      revokedAt: session.revokedAt?.toISOString() ?? null,
      status: session.revokedAt
        ? 'revoked'
        : session.expiresAt <= now
          ? 'expired'
          : 'active',
    }));
  }

  async revokeSession(
    projectId: string,
    ownerId: string,
    userId: string,
    sessionId: string,
  ) {
    await this.getUser(projectId, ownerId, userId);
    const result = await this.prisma.projectUserRefreshToken.updateMany({
      where: { id: sessionId, projectId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count !== 1) {
      throw new NotFoundException('Active session not found');
    }
    await this.recordEvent(projectId, userId, 'session.revoked');
    return { revoked: true, id: sessionId };
  }

  async revokeAllUserSessions(projectId: string, userId: string) {
    const result = await this.prisma.projectUserRefreshToken.updateMany({
      where: {
        projectId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });
    return result.count;
  }

  async getEvents(
    projectId: string,
    ownerId: string,
    query: ProjectUserAuthEventQueryDto,
  ) {
    await this.getOwnedProject(projectId, ownerId);
    const events = await this.prisma.projectUserAuthEvent.findMany({
      where: { projectId, ...(query.userId ? { userId: query.userId } : {}) },
      orderBy: { createdAt: 'desc' },
      take: query.limit,
      select: {
        id: true,
        userId: true,
        eventType: true,
        metadata: true,
        createdAt: true,
      },
    });
    return events.map((event) => ({
      ...event,
      createdAt: event.createdAt.toISOString(),
    }));
  }

  async getSettings(projectId: string, ownerId: string) {
    await this.getOwnedProject(projectId, ownerId);
    const settings = await this.prisma.projectAuthSettings.findUnique({
      where: { projectId },
      select: {
        allowSignups: true,
        requireEmailVerification: true,
        updatedAt: true,
      },
    });
    return {
      allowSignups: settings?.allowSignups ?? true,
      requireEmailVerification: settings?.requireEmailVerification ?? true,
      updatedAt: settings?.updatedAt.toISOString() ?? null,
      userRole: 'authenticated',
    };
  }

  async updateSettings(
    projectId: string,
    ownerId: string,
    input: ProjectUserAuthSettingsDto,
  ) {
    await this.getOwnedProject(projectId, ownerId);
    const settings = await this.prisma.projectAuthSettings.upsert({
      where: { projectId },
      create: {
        projectId,
        allowSignups: input.allowSignups ?? true,
        requireEmailVerification: input.requireEmailVerification ?? true,
      },
      update: {
        ...(input.allowSignups !== undefined
          ? { allowSignups: input.allowSignups }
          : {}),
        ...(input.requireEmailVerification !== undefined
          ? { requireEmailVerification: input.requireEmailVerification }
          : {}),
      },
      select: {
        allowSignups: true,
        requireEmailVerification: true,
        updatedAt: true,
      },
    });
    await this.recordEvent(projectId, null, 'settings.updated', {
      ...(input.allowSignups !== undefined
        ? { allowSignups: settings.allowSignups }
        : {}),
      ...(input.requireEmailVerification !== undefined
        ? { requireEmailVerification: settings.requireEmailVerification }
        : {}),
    });
    return {
      allowSignups: settings.allowSignups,
      requireEmailVerification: settings.requireEmailVerification,
      updatedAt: settings.updatedAt.toISOString(),
      userRole: 'authenticated',
    };
  }

  private recordEvent(
    projectId: string,
    userId: string | null,
    eventType: string,
    metadata?: Record<string, boolean | string>,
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

  private async getOwnedProject(projectId: string, ownerId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, ownerId },
      select: { id: true, schemaName: true, status: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.status !== 'ACTIVE') {
      throw new ServiceUnavailableException(
        'Project database is not active and cannot serve authentication data',
      );
    }
    return project;
  }
}
