import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import {
  quoteSqlIdentifier,
  tenantAuthenticatedRoleName,
  tenantAnonRoleName,
  tenantServiceRoleName,
} from './tenant-database-role.util';

type TenantTransaction = Pick<
  Prisma.TransactionClient,
  '$executeRawUnsafe' | '$queryRawUnsafe'
>;

export async function withTenantRlsContext<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  schemaName: string,
  apiRole: 'anon' | 'authenticated' | 'service',
  userId: string | null,
  operation: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const quotedSchema = quoteSqlIdentifier(schemaName);

  return prisma.$transaction(async (tx) => {
    const ownerRows = await tx.$queryRawUnsafe<Array<{ rolname: string }>>(
      `SELECT owner_role.rolname
       FROM pg_namespace tenant_schema
       JOIN pg_roles owner_role ON owner_role.oid = tenant_schema.nspowner
       WHERE tenant_schema.nspname = $1 AND owner_role.rolsuper = false`,
      schemaName,
    );
    const tenantOwner = ownerRows[0]?.rolname;
    if (!tenantOwner) {
      throw new Error(`Tenant schema "${schemaName}" has no valid owner role`);
    }

    await tx.$executeRawUnsafe(
      `SET LOCAL ROLE ${quoteSqlIdentifier(tenantOwner)}`,
    );
    const requestRole = {
      anon: tenantAnonRoleName(schemaName),
      authenticated: tenantAuthenticatedRoleName(schemaName),
      service: tenantServiceRoleName(schemaName),
    }[apiRole];
    await tx.$executeRawUnsafe(
      `SET LOCAL ROLE ${quoteSqlIdentifier(requestRole)}`,
    );
    await tx.$executeRawUnsafe(`SET LOCAL search_path = ${quotedSchema}`);
    await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '15s'`);
    await tx.$queryRawUnsafe(
      `SELECT
         set_config('request.jwt.claims', $1, true),
         set_config('request.jwt.claim.role', $2, true),
         set_config('request.jwt.claim.sub', $3, true)`,
      JSON.stringify({ role: apiRole, sub: userId }),
      apiRole,
      userId ?? '',
    );

    return operation(tx);
  });
}
