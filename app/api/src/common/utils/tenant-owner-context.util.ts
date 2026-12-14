import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import { quoteSqlIdentifier } from './tenant-database-role.util';

type TenantTransaction = Pick<
  Prisma.TransactionClient,
  '$executeRawUnsafe' | '$queryRawUnsafe'
>;

export async function withTenantOwnerContext<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  schemaName: string,
  operation: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const schema = quoteSqlIdentifier(schemaName);

  return prisma.$transaction(async (tx) => {
    const owners = await tx.$queryRawUnsafe<Array<{ rolname: string }>>(
      `SELECT owner_role.rolname
       FROM pg_namespace tenant_schema
       JOIN pg_roles owner_role ON owner_role.oid = tenant_schema.nspowner
       WHERE tenant_schema.nspname = $1 AND owner_role.rolsuper = false`,
      schemaName,
    );
    const owner = owners[0]?.rolname;
    if (!owner) {
      throw new Error('Project database owner role is unavailable');
    }
    await tx.$executeRawUnsafe(`SET LOCAL ROLE ${quoteSqlIdentifier(owner)}`);
    await tx.$executeRawUnsafe(`SET LOCAL search_path = ${schema}`);
    await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '15s'`);
    return operation(tx);
  });
}
