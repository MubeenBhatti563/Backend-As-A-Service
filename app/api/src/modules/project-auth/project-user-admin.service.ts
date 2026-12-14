import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { withTenantOwnerContext } from '../../common/utils/tenant-owner-context.util';
import { quoteSqlIdentifier } from '../../common/utils/tenant-database-role.util';
import type { ProjectUserAdminListQueryDto } from './dto/project-user-admin.dto';

interface TenantAuthUser {
  id: string;
  email: string;
  role: string;
  metadata: Record<string, unknown> | null;
  is_verified: boolean;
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
    createdAt: user.created_at.toISOString(),
    lastSignInAt: user.last_sign_in_at?.toISOString() ?? null,
  };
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
          Array<{ total: string; verified: string }>
        >(
          `SELECT
             COUNT(*)::text AS total,
             COUNT(*) FILTER (WHERE is_verified)::text AS verified
           FROM ${schema}."users"`,
        );
        const users = await tx.$queryRawUnsafe<TenantAuthUser[]>(
          `SELECT id::text AS id, email, role, metadata, is_verified,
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
          `SELECT id::text AS id, email, role, metadata, is_verified,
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
