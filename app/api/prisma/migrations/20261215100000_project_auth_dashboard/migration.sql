CREATE TABLE "project_auth_settings" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "allow_signups" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "project_auth_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_auth_settings_project_id_key" UNIQUE ("project_id"),
  CONSTRAINT "project_auth_settings_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "project_user_auth_events" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "user_id" TEXT,
  "event_type" VARCHAR(64) NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_user_auth_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_user_auth_events_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "project_user_auth_events_project_id_created_at_idx"
  ON "project_user_auth_events"("project_id", "created_at" DESC);
CREATE INDEX "project_user_auth_events_project_id_user_id_created_at_idx"
  ON "project_user_auth_events"("project_id", "user_id", "created_at" DESC);

DO $$
DECLARE
  tenant RECORD;
BEGIN
  FOR tenant IN
    SELECT p.schema_name
    FROM projects p
    JOIN pg_namespace n ON n.nspname = p.schema_name
    WHERE to_regclass(format('%I.users', p.schema_name)) IS NOT NULL
  LOOP
    EXECUTE format(
      'ALTER TABLE %I.users ADD COLUMN IF NOT EXISTS is_disabled BOOLEAN NOT NULL DEFAULT FALSE',
      tenant.schema_name
    );
  END LOOP;
END
$$;
