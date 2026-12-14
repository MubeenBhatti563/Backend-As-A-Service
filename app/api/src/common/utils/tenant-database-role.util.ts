const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/i;

export function tenantAnonRoleName(schemaName: string) {
  return tenantDatabaseRoleName('anon', schemaName);
}

export function tenantAuthenticatedRoleName(schemaName: string) {
  return tenantDatabaseRoleName('authenticated', schemaName);
}

export function tenantServiceRoleName(schemaName: string) {
  return tenantDatabaseRoleName('service', schemaName);
}

function tenantDatabaseRoleName(
  prefix: 'anon' | 'authenticated' | 'service',
  schemaName: string,
) {
  if (!IDENTIFIER.test(schemaName)) {
    throw new Error('Invalid tenant schema name');
  }
  const roleName = `${prefix}_${schemaName}`;
  if (roleName.length > 63) {
    throw new Error('Tenant anon role name exceeds PostgreSQL limits');
  }
  return roleName;
}

export function quoteSqlIdentifier(value: string) {
  if (!IDENTIFIER.test(value)) {
    throw new Error('Invalid PostgreSQL identifier');
  }
  return `"${value}"`;
}
