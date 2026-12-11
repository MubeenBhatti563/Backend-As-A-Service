CREATE SCHEMA IF NOT EXISTS auth;

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION auth.role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.role', true), '')
$$;

CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  )
$$;

REVOKE ALL ON SCHEMA auth FROM PUBLIC;

DO $$
DECLARE
  tenant RECORD;
  anon_role TEXT;
  service_role TEXT;
BEGIN
  FOR tenant IN
    SELECT p.schema_name, owner_role.rolname AS owner_role
    FROM projects p
    JOIN pg_namespace tenant_schema ON tenant_schema.nspname = p.schema_name
    JOIN pg_roles owner_role ON owner_role.oid = tenant_schema.nspowner
    WHERE owner_role.rolsuper = false
  LOOP
    anon_role := 'anon_' || tenant.schema_name;
    service_role := 'service_' || tenant.schema_name;
    IF length(anon_role) > 63 OR length(service_role) > 63 THEN
      RAISE EXCEPTION 'Derived tenant database role name exceeds PostgreSQL limits for schema %',
        tenant.schema_name;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = anon_role) THEN
      EXECUTE format(
        'CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',
        anon_role
      );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = service_role) THEN
      EXECUTE format(
        'CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS',
        service_role
      );
    END IF;
    EXECUTE format('GRANT %I TO %I', anon_role, tenant.owner_role);
    EXECUTE format('GRANT %I TO %I', service_role, tenant.owner_role);
    EXECUTE format('ALTER ROLE %I NOINHERIT', tenant.owner_role);
    EXECUTE format(
      'GRANT USAGE ON SCHEMA auth TO %I, %I, %I',
      tenant.owner_role,
      anon_role,
      service_role
    );
    EXECUTE format(
      'GRANT USAGE ON SCHEMA %I TO %I, %I',
      tenant.schema_name,
      anon_role,
      service_role
    );
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I, %I',
      tenant.schema_name,
      anon_role,
      service_role
    );
    EXECUTE format(
      'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO %I, %I',
      tenant.schema_name,
      anon_role,
      service_role
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I, %I',
      tenant.owner_role,
      tenant.schema_name,
      anon_role,
      service_role
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO %I, %I',
      tenant.owner_role,
      tenant.schema_name,
      anon_role,
      service_role
    );
  END LOOP;
END
$$;
