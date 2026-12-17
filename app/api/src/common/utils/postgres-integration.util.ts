export function requirePostgresIntegrationDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is required for PostgreSQL integration tests',
    );
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(
      new URL(connectionString).pathname.slice(1),
    );
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  if (!/(test|integration)/i.test(databaseName)) {
    throw new Error(
      'Use a dedicated test database whose name contains "test" or "integration"',
    );
  }

  return databaseName;
}
