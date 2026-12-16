CREATE TYPE "ProjectUserAuthTokenType" AS ENUM (
    'EMAIL_VERIFICATION',
    'PASSWORD_RESET'
);

ALTER TABLE "project_auth_settings"
ADD COLUMN "require_email_verification" BOOLEAN NOT NULL DEFAULT false;

INSERT INTO "project_auth_settings" (
    "id",
    "project_id",
    "allow_signups",
    "require_email_verification",
    "created_at",
    "updated_at"
)
SELECT gen_random_uuid()::text, "id", true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "projects"
ON CONFLICT ("project_id") DO NOTHING;

ALTER TABLE "project_auth_settings"
ALTER COLUMN "require_email_verification" SET DEFAULT true;

CREATE TABLE "project_user_auth_tokens" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "type" "ProjectUserAuthTokenType" NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "consumed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_user_auth_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "project_user_auth_tokens_project_id_fkey"
      FOREIGN KEY ("project_id") REFERENCES "projects"("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "project_user_auth_tokens_token_hash_key"
ON "project_user_auth_tokens"("token_hash");

CREATE INDEX "project_user_auth_tokens_project_id_user_id_type_idx"
ON "project_user_auth_tokens"("project_id", "user_id", "type");

CREATE INDEX "project_user_auth_tokens_expires_at_idx"
ON "project_user_auth_tokens"("expires_at");
