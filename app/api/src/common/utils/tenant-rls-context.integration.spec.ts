import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  tenantAuthenticatedRoleName,
  tenantAnonRoleName,
  tenantServiceRoleName,
} from './tenant-database-role.util';
import { requirePostgresIntegrationDatabase } from './postgres-integration.util';
import { withTenantRlsContext } from './tenant-rls-context.util';

const enabled = process.env.RUN_POSTGRES_INTEGRATION_TESTS === '1';

(enabled ? describe : describe.skip)(
  'PostgreSQL tenant RLS context integration',
  () => {
    let prisma: PrismaService;
    let schemaName: string;
    let otherSchemaName: string;
    let ownerRole: string;
    let otherOwnerRole: string;
    let anonRole: string;
    let authenticatedRole: string;
    let serviceRole: string;
    let currentUser: string;
    const userId = 'c0a80101-0000-4000-8000-000000000001';
    const otherUserId = 'c0a80101-0000-4000-8000-000000000002';

    beforeAll(async () => {
      requirePostgresIntegrationDatabase();

      prisma = new PrismaService();
      schemaName = `it_${randomUUID().replaceAll('-', '')}`;
      otherSchemaName = `it_${randomUUID().replaceAll('-', '')}`;
      ownerRole = `owner_${schemaName}`;
      otherOwnerRole = `owner_${otherSchemaName}`;
      anonRole = tenantAnonRoleName(schemaName);
      authenticatedRole = tenantAuthenticatedRoleName(schemaName);
      serviceRole = tenantServiceRoleName(schemaName);

      const identity = await prisma.$queryRawUnsafe<
        Array<{ currentUser: string }>
      >('SELECT current_user AS "currentUser"');
      currentUser = identity[0]?.currentUser;
      if (!currentUser) {
        throw new Error('Unable to determine database session role');
      }

      await prisma.$executeRawUnsafe(
        `CREATE ROLE "${ownerRole}" NOLOGIN NOINHERIT`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE ROLE "${anonRole}" NOLOGIN NOINHERIT NOBYPASSRLS`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE ROLE "${authenticatedRole}" NOLOGIN NOINHERIT NOBYPASSRLS`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE ROLE "${serviceRole}" NOLOGIN NOINHERIT BYPASSRLS`,
      );
      await prisma.$executeRawUnsafe(
        `GRANT "${anonRole}", "${authenticatedRole}", "${serviceRole}" TO "${ownerRole}"`,
      );
      await prisma.$executeRawUnsafe(
        `GRANT "${ownerRole}" TO "${currentUser.replaceAll('"', '""')}"`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE ROLE "${otherOwnerRole}" NOLOGIN NOINHERIT`,
      );
      await prisma.$executeRawUnsafe(
        `GRANT "${otherOwnerRole}" TO "${currentUser.replaceAll('"', '""')}"`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE SCHEMA "${schemaName}" AUTHORIZATION "${ownerRole}"`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE SCHEMA "${otherSchemaName}" AUTHORIZATION "${otherOwnerRole}"`,
      );
      await prisma.$executeRawUnsafe(
        `GRANT USAGE ON SCHEMA auth TO "${ownerRole}", "${anonRole}", "${authenticatedRole}", "${serviceRole}"`,
      );
      await prisma.$executeRawUnsafe(
        `GRANT USAGE ON SCHEMA "${schemaName}" TO "${anonRole}", "${authenticatedRole}", "${serviceRole}"`,
      );

      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE "${ownerRole}"`);
        await tx.$executeRawUnsafe(
          `CREATE TABLE "${schemaName}"."items" (
            id integer PRIMARY KEY,
            visibility text NOT NULL,
            user_id uuid
          )`,
        );
        await tx.$executeRawUnsafe(
          `INSERT INTO "${schemaName}"."items" (id, visibility)
           VALUES (1, 'public'), (2, 'private'), (3, 'private')`,
        );
        await tx.$executeRawUnsafe(
          `UPDATE "${schemaName}"."items" SET user_id = '${userId}'::uuid WHERE id = 1`,
        );
        await tx.$executeRawUnsafe(
          `UPDATE "${schemaName}"."items" SET user_id = '${otherUserId}'::uuid WHERE id = 3`,
        );
        await tx.$executeRawUnsafe(
          `ALTER TABLE "${schemaName}"."items" ENABLE ROW LEVEL SECURITY`,
        );
        await tx.$executeRawUnsafe(
          `ALTER TABLE "${schemaName}"."items" FORCE ROW LEVEL SECURITY`,
        );
        await tx.$executeRawUnsafe(
          `CREATE POLICY anon_public_rows ON "${schemaName}"."items"
           FOR SELECT TO "${anonRole}"
           USING (auth.role() = 'anon' AND visibility = 'public')`,
        );
        await tx.$executeRawUnsafe(
          `CREATE POLICY authenticated_own_rows ON "${schemaName}"."items"
           FOR SELECT TO "${authenticatedRole}"
           USING (auth.role() = 'authenticated' AND auth.uid() = user_id)`,
        );
        await tx.$executeRawUnsafe(
          `GRANT SELECT ON "${schemaName}"."items" TO "${anonRole}", "${authenticatedRole}", "${serviceRole}"`,
        );
      });
      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE "${otherOwnerRole}"`);
        await tx.$executeRawUnsafe(
          `CREATE TABLE "${otherSchemaName}"."items" (id integer PRIMARY KEY)`,
        );
        await tx.$executeRawUnsafe(
          `INSERT INTO "${otherSchemaName}"."items" (id) VALUES (99)`,
        );
      });
    });

    afterAll(async () => {
      if (!prisma) return;
      if (schemaName) {
        await prisma.$executeRawUnsafe(
          `DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`,
        );
      }
      if (otherSchemaName) {
        await prisma.$executeRawUnsafe(
          `DROP SCHEMA IF EXISTS "${otherSchemaName}" CASCADE`,
        );
      }
      if (
        ownerRole &&
        otherOwnerRole &&
        anonRole &&
        authenticatedRole &&
        serviceRole &&
        currentUser
      ) {
        const roleRows = await prisma.$queryRawUnsafe<
          Array<{ rolname: string }>
        >(
          'SELECT rolname FROM pg_roles WHERE rolname IN ($1, $2, $3, $4, $5)',
          ownerRole,
          otherOwnerRole,
          anonRole,
          authenticatedRole,
          serviceRole,
        );
        const existingRoles = new Set(roleRows.map((row) => row.rolname));
        if (existingRoles.has(ownerRole)) {
          await prisma.$executeRawUnsafe(
            `REVOKE "${ownerRole}" FROM "${currentUser.replaceAll('"', '""')}"`,
          );
        }
        if (existingRoles.has(otherOwnerRole)) {
          await prisma.$executeRawUnsafe(
            `REVOKE "${otherOwnerRole}" FROM "${currentUser.replaceAll('"', '""')}"`,
          );
        }
        if (existingRoles.has(ownerRole) && existingRoles.has(anonRole)) {
          await prisma.$executeRawUnsafe(
            `REVOKE "${anonRole}" FROM "${ownerRole}"`,
          );
        }
        if (
          existingRoles.has(ownerRole) &&
          existingRoles.has(authenticatedRole)
        ) {
          await prisma.$executeRawUnsafe(
            `REVOKE "${authenticatedRole}" FROM "${ownerRole}"`,
          );
        }
        if (existingRoles.has(ownerRole) && existingRoles.has(serviceRole)) {
          await prisma.$executeRawUnsafe(
            `REVOKE "${serviceRole}" FROM "${ownerRole}"`,
          );
        }
        const authSchema = await prisma.$queryRawUnsafe<
          Array<{ exists: boolean }>
        >(
          "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') AS exists",
        );
        for (const role of [
          anonRole,
          authenticatedRole,
          serviceRole,
          ownerRole,
          otherOwnerRole,
        ]) {
          if (!existingRoles.has(role)) continue;
          if (authSchema[0]?.exists) {
            await prisma.$executeRawUnsafe(
              `REVOKE USAGE ON SCHEMA auth FROM "${role}"`,
            );
          }
          await prisma.$executeRawUnsafe(`DROP ROLE IF EXISTS "${role}"`);
        }
      }
      await prisma.$disconnect();
    });

    it('has the project-user auth migrations deployed', async () => {
      const migrationObjects = await prisma.$queryRaw<
        Array<{ tokenTable: string | null; emailVerificationColumn: boolean }>
      >`
        SELECT
          to_regclass('public.project_user_auth_tokens')::text AS "tokenTable",
          EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'project_auth_settings'
              AND column_name = 'require_email_verification'
          ) AS "emailVerificationColumn"
      `;

      expect(migrationObjects[0]).toEqual({
        tokenTable: 'project_user_auth_tokens',
        emailVerificationColumn: true,
      });
    });

    it('applies anon policies and allows service bypass with scoped claims', async () => {
      const anonResult = await withTenantRlsContext(
        prisma,
        schemaName,
        'anon',
        null,
        async (tx) => {
          const rows = await tx.$queryRawUnsafe<Array<{ id: number }>>(
            'SELECT id FROM items ORDER BY id',
          );
          const claims = await tx.$queryRawUnsafe<
            Array<{
              uid: string | null;
              role: string;
              claims: { role: string };
            }>
          >(
            'SELECT auth.uid() AS uid, auth.role() AS role, auth.jwt() AS claims',
          );
          return { rows, claims: claims[0] };
        },
      );
      expect(anonResult.rows).toEqual([{ id: 1 }]);
      expect(anonResult.claims).toMatchObject({
        uid: null,
        role: 'anon',
        claims: { role: 'anon', sub: null },
      });

      const serviceRows = await withTenantRlsContext(
        prisma,
        schemaName,
        'service',
        null,
        (tx) =>
          tx.$queryRawUnsafe<Array<{ id: number }>>(
            'SELECT id FROM items ORDER BY id',
          ),
      );
      expect(serviceRows).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);

      const authenticatedRows = await withTenantRlsContext(
        prisma,
        schemaName,
        'authenticated',
        userId,
        (tx) =>
          tx.$queryRawUnsafe<Array<{ id: number }>>(
            'SELECT id FROM items ORDER BY id',
          ),
      );
      expect(authenticatedRows).toEqual([{ id: 1 }]);

      const otherUserRows = await withTenantRlsContext(
        prisma,
        schemaName,
        'authenticated',
        otherUserId,
        (tx) =>
          tx.$queryRawUnsafe<Array<{ id: number }>>(
            'SELECT id FROM items ORDER BY id',
          ),
      );
      expect(otherUserRows).toEqual([{ id: 3 }]);
    });

    it('prevents a tenant database role from querying another tenant schema', async () => {
      await expect(
        withTenantRlsContext(prisma, schemaName, 'service', null, (tx) =>
          tx.$queryRawUnsafe<Array<{ id: number }>>(
            `SELECT id FROM "${otherSchemaName}".items`,
          ),
        ),
      ).rejects.toThrow();
    });
  },
);
