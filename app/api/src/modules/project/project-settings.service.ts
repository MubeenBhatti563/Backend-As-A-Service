import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type ApiKey, type ProjectEnvVar } from '@prisma/client';
import {
  decryptSecret,
  encryptSecret,
  generateCryptoToken,
  hashToken,
} from '@baas/crypto-utils';
import type {
  OverviewProjectStatus,
  ProjectApiKeyItem,
  ProjectApiKeyRole,
  ProjectEnvVarItem,
  ProjectSettingsData,
} from '@baas/types';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { S3ObjectStore } from '../../infra/storage/s3-object.store';
import {
  tenantAnonRoleName,
  tenantServiceRoleName,
} from '../../common/utils/tenant-database-role.util';
import type {
  CreateProjectApiKeyDto,
  CreateProjectEnvVarDto,
  UpdateProjectEnvVarDto,
  UpdateProjectSettingsDto,
} from './dto/project-settings.dto';

const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/;
const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
const SECRET_MASK = '•'.repeat(12);

@Injectable()
export class ProjectSettingsService {
  private readonly logger = new Logger(ProjectSettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly objectStore?: S3ObjectStore,
  ) {}

  private getEncryptionSecret(): string {
    return (
      this.config?.get<string>('ENV_ENCRYPTION_KEY') ??
      this.config?.get<string>('SESSION_SECRET') ??
      'local-development-fallback-secret-key'
    );
  }

  private getEndpointUrl(projectId: string): string {
    const rawBase =
      this.config?.get<string>('API_PUBLIC_URL') ??
      this.config?.get<string>('BACKEND_URL') ??
      `http://localhost:${this.config?.get<string>('PORT') ?? '3000'}`;
    const base = rawBase.replace(/\/+$/, '');
    return `${base}/api/v1/client/${encodeURIComponent(projectId)}`;
  }

  private presentStatus(
    status: 'ACTIVE' | 'PAUSED' | 'PENDING',
  ): OverviewProjectStatus {
    if (status === 'ACTIVE') return 'active';
    if (status === 'PAUSED') return 'paused';
    return 'pending';
  }

  private presentApiKey(key: ApiKey): ProjectApiKeyItem {
    return {
      id: key.id,
      name: key.name,
      role: key.role,
      keyPrefix: key.keyPrefix,
      maskedKey: `${key.keyPrefix}${'•'.repeat(24)}`,
      status: key.status,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      revokedAt: key.revokedAt?.toISOString() ?? null,
      expiresAt: key.expiresAt?.toISOString() ?? null,
      createdAt: key.createdAt.toISOString(),
    };
  }

  private presentEnvVar(envVar: ProjectEnvVar): ProjectEnvVarItem {
    return {
      id: envVar.id,
      name: envVar.name,
      value: envVar.isSecret ? SECRET_MASK : envVar.value,
      visibility: envVar.isSecret ? 'Secret' : 'Public',
      updatedAt: envVar.updatedAt.toISOString(),
    };
  }

  private buildApiKeyMaterial(role: ProjectApiKeyRole) {
    const prefix = role === 'anon' ? 'pk' : 'sk';
    const raw = `${prefix}_live_${generateCryptoToken(32)}`;
    return {
      raw,
      keyPrefix: raw.slice(0, 12),
      keyHash: hashToken(raw),
    };
  }

  private async getOwnedProject(projectId: string, userId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, ownerId: userId },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async getSettings(
    projectId: string,
    userId: string,
  ): Promise<ProjectSettingsData> {
    const project = await this.getOwnedProject(projectId, userId);
    const [apiKeys, envVars] = await Promise.all([
      this.prisma.apiKey.findMany({
        where: { projectId, revokedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.projectEnvVar.findMany({
        where: { projectId },
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        region: project.deploymentRegion,
        status: this.presentStatus(project.status),
        schemaName: project.schemaName,
        createdAt: project.createdAt.toISOString(),
      },
      endpointUrl: this.getEndpointUrl(project.id),
      apiKeys: apiKeys.map((key) => this.presentApiKey(key)),
      envVars: envVars.map((item) => this.presentEnvVar(item)),
    };
  }

  async updateProject(
    projectId: string,
    userId: string,
    dto: UpdateProjectSettingsDto,
  ) {
    await this.getOwnedProject(projectId, userId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description || null }
            : {}),
        },
      });
      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: next.name,
          type: 'PROJECT_UPDATED',
          description: 'Project settings updated',
        },
      });
      return next;
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      region: updated.deploymentRegion,
      status: this.presentStatus(updated.status),
    };
  }

  async createApiKey(
    projectId: string,
    userId: string,
    dto: CreateProjectApiKeyDto,
  ) {
    const project = await this.getOwnedProject(projectId, userId);
    const material = this.buildApiKeyMaterial(dto.role);

    const created = await this.prisma.$transaction(async (tx) => {
      const key = await tx.apiKey.create({
        data: {
          projectId,
          createdBy: userId,
          name: dto.name,
          role: dto.role,
          keyPrefix: material.keyPrefix,
          keyHash: material.keyHash,
        },
      });
      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: project.name,
          type: 'API_KEY_CREATED',
          description: `Created ${dto.role} API key "${dto.name}"`,
        },
      });
      return key;
    });

    return {
      apiKey: this.presentApiKey(created),
      rawKey: material.raw,
    };
  }

  async regenerateApiKeys(projectId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, userId);
    const anon = this.buildApiKeyMaterial('anon');
    const service = this.buildApiKeyMaterial('service');
    const now = new Date();

    const createdKeys = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.apiKey.updateMany({
        where: { projectId, revokedAt: null },
        data: { revokedAt: now },
      });

      const anonKey = await tx.apiKey.create({
        data: {
          projectId,
          createdBy: userId,
          name: 'Default publishable key',
          role: 'anon',
          keyPrefix: anon.keyPrefix,
          keyHash: anon.keyHash,
        },
      });

      const serviceKey = await tx.apiKey.create({
        data: {
          projectId,
          createdBy: userId,
          name: 'Default secret key',
          role: 'service',
          keyPrefix: service.keyPrefix,
          keyHash: service.keyHash,
        },
      });

      if (revoked.count > 0) {
        await tx.activityLog.create({
          data: {
            userId,
            projectId,
            projectName: project.name,
            type: 'API_KEY_REVOKED',
            description: `Revoked ${revoked.count} active API key(s) during key regeneration`,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: project.name,
          type: 'API_KEY_CREATED',
          description: 'Regenerated project anon and service API keys',
        },
      });

      return [serviceKey, anonKey];
    });

    return {
      anon: anon.raw,
      service: service.raw,
      apiKeys: createdKeys.map((key) => this.presentApiKey(key)),
    };
  }

  async revokeApiKey(projectId: string, userId: string, keyId: string) {
    const project = await this.getOwnedProject(projectId, userId);

    const existing = await this.prisma.apiKey.findFirst({
      where: { id: keyId, projectId, revokedAt: null },
    });
    if (!existing) throw new NotFoundException('API key not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.apiKey.updateMany({
        where: { id: keyId, projectId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: project.name,
          type: 'API_KEY_REVOKED',
          description: `Revoked ${existing.role} API key "${existing.name}"`,
        },
      });
    });

    return { revoked: true, id: keyId };
  }

  async createEnvVar(
    projectId: string,
    userId: string,
    dto: CreateProjectEnvVarDto,
  ): Promise<ProjectEnvVarItem> {
    await this.getOwnedProject(projectId, userId);
    const isSecret = dto.visibility === 'Secret';
    const storedValue = isSecret
      ? encryptSecret(dto.value, this.getEncryptionSecret())
      : dto.value;

    try {
      const created = await this.prisma.projectEnvVar.create({
        data: {
          projectId,
          name: dto.name,
          value: storedValue,
          isSecret,
        },
      });
      return this.presentEnvVar(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Environment variable "${dto.name}" already exists`,
        );
      }
      throw error;
    }
  }

  async updateEnvVar(
    projectId: string,
    userId: string,
    envId: string,
    dto: UpdateProjectEnvVarDto,
  ): Promise<ProjectEnvVarItem> {
    await this.getOwnedProject(projectId, userId);
    const existing = await this.prisma.projectEnvVar.findFirst({
      where: { id: envId, projectId },
    });
    if (!existing) {
      throw new NotFoundException('Environment variable not found');
    }

    const nextIsSecret =
      dto.visibility !== undefined
        ? dto.visibility === 'Secret'
        : existing.isSecret;

    let nextValue = existing.value;
    if (dto.value !== undefined) {
      nextValue = nextIsSecret
        ? encryptSecret(dto.value, this.getEncryptionSecret())
        : dto.value;
    } else if (nextIsSecret !== existing.isSecret) {
      const secret = this.getEncryptionSecret();
      nextValue = nextIsSecret
        ? encryptSecret(existing.value, secret)
        : decryptSecret(existing.value, secret);
    }

    try {
      const updated = await this.prisma.projectEnvVar.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          value: nextValue,
          isSecret: nextIsSecret,
        },
      });
      return this.presentEnvVar(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Environment variable "${dto.name}" already exists`,
        );
      }
      throw error;
    }
  }

  async deleteEnvVar(projectId: string, userId: string, envId: string) {
    await this.getOwnedProject(projectId, userId);
    const result = await this.prisma.projectEnvVar.deleteMany({
      where: { id: envId, projectId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Environment variable not found');
    }
    return { deleted: true, id: envId };
  }

  async pauseProject(projectId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, userId);
    if (project.status === 'PENDING') {
      throw new BadRequestException('Project is still provisioning');
    }
    if (project.status === 'PAUSED') {
      return { id: project.id, status: 'paused' as const };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: 'PAUSED' },
      });
      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: project.name,
          type: 'PROJECT_PAUSED',
          description: 'Project paused',
        },
      });
    });

    return { id: project.id, status: 'paused' as const };
  }

  async resumeProject(projectId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, userId);
    if (project.status === 'PENDING') {
      throw new BadRequestException('Project is still provisioning');
    }
    if (project.status === 'ACTIVE') {
      return { id: project.id, status: 'active' as const };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: 'ACTIVE' },
      });
      await tx.activityLog.create({
        data: {
          userId,
          projectId,
          projectName: project.name,
          type: 'PROJECT_RESUMED',
          description: 'Project resumed',
        },
      });
    });

    return { id: project.id, status: 'active' as const };
  }

  async resetProjectDatabase(projectId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, userId);
    if (!IDENTIFIER.test(project.schemaName)) {
      throw new NotFoundException('Project schema not found');
    }

    const tables = await this.prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT c.relname AS name
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relkind IN ('r', 'p')`,
      project.schemaName,
    );

    for (const table of tables) {
      if (IDENTIFIER.test(table.name)) {
        await this.prisma.$executeRawUnsafe(
          `DROP TABLE IF EXISTS ${quote(project.schemaName)}.${quote(table.name)} CASCADE`,
        );
      }
    }

    const now = new Date();
    const periodStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    await this.prisma.projectUsage.updateMany({
      where: { projectId, periodStart },
      data: { dbBytes: 0n },
    });

    return { reset: true, droppedTables: tables.length };
  }

  async deleteProject(projectId: string, userId: string) {
    const project = await this.getOwnedProject(projectId, userId);

    const storageObjects = await this.prisma.storageObject.findMany({
      where: { bucket: { projectId } },
      select: { objectKey: true },
    });

    if (this.objectStore && storageObjects.length > 0) {
      await Promise.all(
        storageObjects.map(async (obj) => {
          try {
            await this.objectStore?.delete(obj.objectKey);
          } catch (error) {
            this.logger.warn(
              `Failed to remove storage object "${obj.objectKey}" during deletion of project ${projectId}`,
              error instanceof Error ? error.stack : undefined,
            );
          }
        }),
      );
    }

    if (IDENTIFIER.test(project.schemaName)) {
      const roleRows = await this.prisma.$queryRawUnsafe<
        Array<{ rolname?: unknown; rolsuper?: unknown }>
      >(
        `SELECT r.rolname, r.rolsuper
         FROM pg_namespace n
         JOIN pg_roles r ON r.oid = n.nspowner
         WHERE n.nspname = $1`,
        project.schemaName,
      );
      const roleRow = Array.isArray(roleRows) ? roleRows[0] : undefined;
      const tenantRole =
        typeof roleRow?.rolname === 'string' &&
        roleRow.rolsuper !== true &&
        IDENTIFIER.test(roleRow.rolname)
          ? roleRow.rolname
          : null;

      await this.prisma.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS ${quote(project.schemaName)} CASCADE`,
      );

      if (tenantRole) {
        for (const databaseRole of [
          tenantAnonRoleName(project.schemaName),
          tenantServiceRoleName(project.schemaName),
        ]) {
          const roleRows = await this.prisma.$queryRawUnsafe<
            Array<{ exists: boolean }>
          >(
            'SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = $1) AS exists',
            databaseRole,
          );
          if (!roleRows[0]?.exists) continue;
          try {
            await this.prisma.$executeRawUnsafe(
              `REVOKE ${quote(databaseRole)} FROM ${quote(tenantRole)}`,
            );
            await this.prisma.$executeRawUnsafe(
              `REVOKE USAGE ON SCHEMA auth FROM ${quote(databaseRole)}, ${quote(tenantRole)}`,
            );
            await this.prisma.$executeRawUnsafe(
              `DROP ROLE IF EXISTS ${quote(databaseRole)}`,
            );
          } catch (error) {
            this.logger.warn(
              `Unable to drop database role "${databaseRole}" for project ${projectId}`,
              error instanceof Error ? error.stack : undefined,
            );
          }
        }
        try {
          await this.prisma.$executeRawUnsafe(
            `DROP ROLE IF EXISTS ${quote(tenantRole)}`,
          );
        } catch (error) {
          this.logger.warn(
            `Unable to drop tenant role "${tenantRole}" for project ${projectId}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }
    }

    await this.prisma.project.delete({ where: { id: projectId } });
    return { deleted: true, id: projectId };
  }
}
