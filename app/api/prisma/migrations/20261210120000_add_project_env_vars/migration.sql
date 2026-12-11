CREATE TABLE "project_env_vars" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "value" TEXT NOT NULL,
  "is_secret" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "project_env_vars_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_env_vars_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "project_env_vars_project_id_name_key" ON "project_env_vars"("project_id", "name");
CREATE INDEX "project_env_vars_project_id_idx" ON "project_env_vars"("project_id");
