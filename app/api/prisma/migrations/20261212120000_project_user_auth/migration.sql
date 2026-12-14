CREATE TABLE "project_user_refresh_tokens" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_user_refresh_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_user_refresh_tokens_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "project_user_refresh_tokens_token_hash_key"
  ON "project_user_refresh_tokens"("token_hash");
CREATE INDEX "project_user_refresh_tokens_project_id_user_id_idx"
  ON "project_user_refresh_tokens"("project_id", "user_id");
CREATE INDEX "project_user_refresh_tokens_expires_at_idx"
  ON "project_user_refresh_tokens"("expires_at");

DO $$
DECLARE
  tenant RECORD;
  authenticated_role TEXT;
BEGIN
  FOR tenant IN
    SELECT p.schema_name, owner_role.rolname AS owner_role
    FROM projects p
    JOIN pg_namespace tenant_schema ON tenant_schema.nspname = p.schema_name
    JOIN pg_roles owner_role ON owner_role.oid = tenant_schema.nspowner
    WHERE owner_role.rolsuper = false
  LOOP
    authenticated_role := 'authenticated_' || tenant.schema_name;
    IF length(authenticated_role) > 63 THEN
      RAISE EXCEPTION 'Derived authenticated role name exceeds PostgreSQL limits for schema %',
        tenant.schema_name;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = authenticated_role) THEN
      EXECUTE format(
        'CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',
        authenticated_role
      );
    END IF;
    EXECUTE format('GRANT %I TO %I', authenticated_role, tenant.owner_role);
    EXECUTE format(
      'GRANT USAGE ON SCHEMA auth TO %I',
      authenticated_role
    );
    EXECUTE format(
      'GRANT USAGE ON SCHEMA %I TO %I',
      tenant.schema_name,
      authenticated_role
    );
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I',
      tenant.schema_name,
      authenticated_role
    );
    EXECUTE format(
      'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO %I',
      tenant.schema_name,
      authenticated_role
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I',
      tenant.owner_role,
      tenant.schema_name,
      authenticated_role
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO %I',
      tenant.owner_role,
      tenant.schema_name,
      authenticated_role
    );
  END LOOP;
END
$$;
