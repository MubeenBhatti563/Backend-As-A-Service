# Database Architecture & Tenant Data Management

This document details the multi-tenant database subsystem, schema isolation model, catalog introspection, and security architecture.

---

## 1. Multi-Tenant Schema Isolation

Every project provisioned in the platform receives a dedicated, isolated PostgreSQL schema:

- **Schema Format**: `tenant_<project_id>` (e.g. `tenant_1ec95258_ffc3_4cac_9e6a_132076ed7db6`).
- **Provisioning**: Managed asynchronously by the BullMQ background database worker (`src/workers/db-workers/db.processor.ts`).
- **Isolation Boundary**: All tenant tables, indexes, constraints, and policies reside strictly within `project.schemaName`.
- **Identifier Security**: Every table, column, constraint, index, and policy identifier is strictly validated against the regex `/^[a-z_][a-z0-9_]{0,62}$/` and safely quoted using `quote()` to prevent SQL injection.

---

## 2. Table Subsystem & Capabilities

Each tenant table in `/dashboard/projects/[id]/database/tables/[tableName]` has 5 dedicated views:

```
/dashboard/projects/[id]/database/tables/[tableName]
├── /               -> Data grid (interactive pagination, search, row insert/edit/delete)
├── /structure      -> Column schema, primary keys, nullability, unique/foreign keys
├── /relationships  -> Incoming & outgoing foreign keys, interactive ER canvas
├── /indexes        -> B-tree/Hash/GIN/GiST index manager & byte size tracking
└── /policies       -> Row-Level Security (RLS) toggle & pg_policies management
```

### A. Data Grid (`/tables/[tableName]`)

- **Pagination & Search**: `GET /project/:id/database/tables/:tableName?page=1&pageSize=50&q=...`
- **Mutations**:
  - Insert row: `POST /project/:id/database/tables/:tableName/rows`
  - Update row: `PATCH /project/:id/database/tables/:tableName/rows/:rowId`
  - Single delete: `DELETE /project/:id/database/tables/:tableName/rows/:rowId`
  - Bulk delete: `POST /project/:id/database/tables/:tableName/rows/delete-many`
- **Safety**: Primary keys (`id`) default to `gen_random_uuid()` and are non-editable.

### B. Table Structure (`/tables/[tableName]/structure`)

- **Introspection**: Reads `information_schema.columns`, `pg_constraint`, and `pg_attribute`.
- **Add Column**: `POST /project/:id/database/tables/:tableName/columns`
  - Supported types: `text`, `integer`, `bigint`, `boolean`, `uuid`, `timestamptz`, `jsonb`.
  - Supports default values, nullability, unique constraint, and foreign key constraint at column creation.
- **Drop Column**: `DELETE /project/:id/database/tables/:tableName/columns/:columnName` (primary keys cannot be dropped).

### C. Foreign Keys & Entity-Relationships (`/tables/[tableName]/relationships`)

- **Global ER Canvas**: `GET /project/:id/database/relationships` produces a topological ER diagram with auto-arranged node positions via React Flow.
- **Table Relationships**: `GET /project/:id/database/tables/:tableName/relationships` returns directional metadata (incoming vs outgoing), cardinality (`1:1` or `1:N`), constraint names, and `ON DELETE` rules.
- **Add Foreign Key**: `POST /project/:id/database/tables/:tableName/relationships`
  - Validates source table and target table/column existence.
  - Supports `ON DELETE`: `NO ACTION`, `RESTRICT`, `CASCADE`, `SET NULL`.
  - Auto-generates constraint names capped at 63 characters (`fk_<source>_<col>_<target>_<col>`).

### D. Table Indexes (`/tables/[tableName]/indexes`)

- **Catalog Source**: `pg_index`, `pg_class`, `pg_am`, and `pg_namespace`.
- **Create Index**: `POST /project/:id/database/tables/:tableName/indexes`
  - Methods: `btree` (default), `hash`, `gin`, `gist`.
  - Unique index support (`isUnique: true`).
- **Drop Index**: `DELETE /project/:id/database/tables/:tableName/indexes/:indexName` (primary key indexes are protected).

---

## 3. Row-Level Security (RLS) & Policies

Row-Level Security enforces authorization directly at the database engine level.

### A. Lifecycle & Toggle

- **Status Introspection**: Queried via `c.relrowsecurity AS rls` on `pg_class`.
- **Toggle API**: `PATCH /project/:id/database/tables/:tableName/rls`
  ```sql
  ALTER TABLE "tenant_abc"."posts" ENABLE ROW LEVEL SECURITY;
  -- or
  ALTER TABLE "tenant_abc"."posts" DISABLE ROW LEVEL SECURITY;
  ```
- **Creation-time RLS**: `CreateTableDialog` includes an optional "Enable Row Level Security" switch during initial table creation.

### B. Security Warning

> [!WARNING]
> When Row-Level Security is enabled on a PostgreSQL table without any defined policies, PostgreSQL denies all reads and writes to non-superusers by default. The dashboard displays an explicit warning alert prompting users to create at least one policy.

### C. API-key roles and claims

Each tenant schema has dedicated `anon_<schema>` and
`authenticated_<schema>` database roles with `NOBYPASSRLS`, plus a dedicated
`service_<schema>` role with `BYPASSRLS`. These roles receive only
tenant-schema DML privileges. The tenant owner role is
`NOINHERIT`, so it must explicitly switch to one of these roles per request.
The RLS context sets a transaction-local database role, tenant-only
`search_path`, and `request.jwt.claims`/`request.jwt.claim.role`. Anon API-key
requests set an empty `sub`; validated project-user access tokens switch to the
authenticated role and set `sub` to the verified tenant user UUID. The
Database UI maps logical `anon` and `authenticated` policy roles to the
schema-specific PostgreSQL roles. `auth.role()`, `auth.jwt()`, and `auth.uid()`
read these transaction-local claims.

### D. Policy Management (CRUD)

- **Catalog Introspection**: `GET /project/:id/database/tables/:tableName/policies`
  Queries `pg_policies` with explicit casting to ensure Prisma deserialization:
  ```sql
  SELECT
    policyname::text AS name,
    cmd::text AS command,
    roles::text[] AS roles,
    qual::text AS "using",
    with_check::text AS "withCheck"
  FROM pg_policies
  WHERE schemaname = $1 AND tablename = $2
  ORDER BY policyname
  ```
- **Create Policy**: `POST /project/:id/database/tables/:tableName/policies`
  - **Trust Boundary & Expression Validation**: Authenticated project owners are permitted to author boolean SQL predicates for their own `tenant_<id>` schema, but `validatePolicyExpression()` inspects `USING` and `WITH CHECK` expressions via `analyzeSqlStatement()` before executing `CREATE POLICY`:
    - Rejects empty expressions, semicolons (`;`) outside string literals, and unbalanced parentheses so expressions cannot escape the `USING (...)` / `WITH CHECK (...)` clause.
    - Blocks `RESTRICTED_SQL_PATTERNS` and `pg_sleep` even when obfuscated with SQL comments.
  - Syntax:
    ```sql
    CREATE POLICY <name> ON <schema>.<table>
      FOR [ALL | SELECT | INSERT | UPDATE | DELETE]
      TO <roles>
      [ USING ( <using_expression> ) ]
      [ WITH CHECK ( <check_expression> ) ];
    ```
  - Command Rules:
    - `SELECT` & `DELETE`: Require `USING` clause; cannot have `WITH CHECK`.
    - `INSERT`: Requires `WITH CHECK` clause; cannot have `USING`.
    - `UPDATE` & `ALL`: Can accept both `USING` and `WITH CHECK`.
- **Drop Policy**: `DELETE /project/:id/database/tables/:tableName/policies/:policyName`
  ```sql
  DROP POLICY "<name>" ON "<schema>"."<table>";
  ```

### E. Built-in Policy Presets

The `AddPolicyDialog` provides common architectural presets:

1. **Public Read Access**: `SELECT` for `public` with `USING (true)`.
2. **API Client Read**: `SELECT` for `anon` with `USING (true)`.
3. **API Client Insert**: `INSERT` for `anon` with `WITH CHECK (true)`.
4. **Authenticated User Owns Rows**: `ALL` for `authenticated` with
   `auth.uid() = user_id` in `USING` and `WITH CHECK`.
5. **Custom**: Freeform SQL boolean expressions.

## 4. Tenant Data REST Gateway

External clients call
`/api/v1/client/:projectId/data/:tableName` with their key in `x-api-key`.
The guard binds the route project ID to the key's project, rejects paused
projects with `503`, and attaches the trusted project schema and key role to
the request. Successful requests flow through the existing daily project API
request telemetry.

| Method | Behavior |
| ------ | -------- |
| `GET` | List rows with optional `select`, `filters`, `order`, `limit` (default 100, maximum 500), and `offset`. |
| `POST` | Insert a row using the JSON object of column values as the request body. |
| `PATCH` | Update rows with `{ "filters": [...], "values": {...} }`; at least one filter is required. |
| `DELETE` | Delete matching rows using the `filters` query parameter; at least one filter is required. |

`filters` is a URL-encoded JSON array of `{ "column", "op", "value" }`
expressions. Supported operators are `eq`, `neq`, `gt`, `gte`, `lt`, `lte`,
`like`, `ilike`, `is`, and `in`; multiple filters are combined with `AND`.
`order` accepts comma-separated `column.asc` or `column.desc` terms. SQL
identifiers are validated against table metadata and values are parameterized.
Sensitive columns (passwords, secrets, tokens, and API/private keys) cannot be
selected, filtered, inserted, or updated through this gateway.

Anon-key requests execute as the tenant's non-bypassing anon role and are
rejected unless the target table has RLS enabled; row access is then restricted
by its policies. A valid project-user access token sent as a Bearer token
switches to the non-bypassing authenticated role and populates `auth.uid()`.
Service-key requests execute as the tenant's `BYPASSRLS` service role. All
gateway requests run in a transaction with a tenant-only `search_path` and a
15-second statement timeout.

## 5. Project-user authentication

The separate `ProjectAuthModule` exposes client endpoints under
`/api/v1/client/:projectId/auth`. Signup, signin, refresh, logout, and
`GET /user` require a project anon key in `x-api-key`; the current-user endpoint
also requires a valid Bearer access token.

Signup and signin use Argon2id password hashes against the tenant's `users`
table. Access tokens are HS256 JWTs signed with the separate
`PROJECT_AUTH_JWT_SECRET`, expire after 15 minutes, and are bound to one
project through their audience. Opaque refresh tokens are stored only as
SHA-256 hashes, expire after 30 days, and rotate atomically. Revoking a refresh
token does not invalidate already-issued access tokens until their short
expiry. Email verification and password-recovery flows for project users are
not included yet; `emailVerified` reflects the tenant user row.

The dashboard Authentication page reads the project user list and individual
user details through session-protected routes:

- `GET /api/v1/project/:projectId/auth/users?q=&limit=25&offset=0`
- `GET /api/v1/project/:projectId/auth/users/:userId`
- `POST /api/v1/project/:projectId/auth/users`
- `PATCH` and `DELETE /api/v1/project/:projectId/auth/users/:userId`
- `PATCH /api/v1/project/:projectId/auth/users/:userId/password`
- `GET /api/v1/project/:projectId/auth/users/:userId/sessions`
- `DELETE /api/v1/project/:projectId/auth/users/:userId/sessions/:sessionId`
- `GET` and `PATCH /api/v1/project/:projectId/auth/users/settings`
- `GET /api/v1/project/:projectId/auth/users/events?userId=`

These routes require the signed-in project owner, verify project ownership,
and return profile metadata without password hashes. The dashboard can create,
verify/unverify, disable/enable, delete users, and set a temporary password.
Disabling a user blocks their access JWT on each API request; password reset,
disable, delete, and individual session revocation invalidate refresh tokens.
Access JWTs already issued remain valid for at most 15 minutes after refresh
revocation. The fixed `authenticated` database role is not user-editable;
authorization is defined through RLS policies. Public signup can be disabled
in project auth settings. Auth events cover successful signup/signin, refresh,
signout, and dashboard account/session/settings changes.

Email delivery/verification workflows, self-service password recovery,
external identity providers, and device-level session metadata are not
implemented.

Configure a unique random `PROJECT_AUTH_JWT_SECRET` of at least 32 characters.
Do not reuse the platform dashboard JWT or session secret. Existing databases
receive an `authenticated_<schema>` role and refresh-token table through the
new migration; new tenants provision the role during tenant creation.

---

## 6. SQL Workspace & Query Execution Engine

The interactive SQL Editor (`/dashboard/projects/[id]/database/sql-editor`) enables developers to run arbitrary queries directly against their tenant database schema.

### A. Monaco Editor Frontend Integration

- **Editor Engine**: Powered by `@monaco-editor/react` (VS Code's editor core).
- **Custom Theme (`baas-dark`)**: Styled to match `#090D16` input background with custom syntax highlighting tokens for SQL keywords, strings, identifiers, and comments.
- **Schema-Aware Autocompletion**: Registers a PostgreSQL completion provider (properly disposed on unmount to avoid duplicate providers) supplying real-time suggestions for:
  - Standard SQL keywords (`SELECT`, `JOIN`, `WHERE`, `GROUP BY`, etc.).
  - Project-specific table names (derived from the project overview).
  - Project-specific column names and data types (enriched from the schema relationship catalog).
- **Execution Shortcuts**: `Cmd + Enter` (macOS) and `Ctrl + Enter` (Linux / Windows) immediately trigger execution without requiring a mouse click.
- **Local Query History**: Successfully run or saved queries are persisted in `localStorage` under `baas_sql_history_${projectId}` for instant recall.

### B. Backend Execution Sandbox & Security

- **Endpoint**: `POST /api/v1/project/:id/database/query`
- **Payload**: `{ sql: string }` (maximum 20,000 characters).
- **Tenant Role & Schema Isolation**: The query looks up the project schema's non-superuser owning role (`pg_namespace.nspowner`) and executes inside a PostgreSQL transaction with:
  ```sql
  SET LOCAL ROLE quote(tenantRole);
  SET LOCAL search_path = quote(project.schemaName);
  ```
  Omitting `public` from `search_path` and switching to the isolated tenant role ensures queries like `SELECT * FROM users` resolve strictly inside the tenant schema without exposing platform tables (`platform_users`, `projects`, `api_keys`, `sessions`) or other tenant schemas.
- **Comment-Aware SQL Classification**: Leading line (`--`) and block (`/* ... */`) comments and quoted string literals are parsed before checking restricted patterns or deciding between row-returning execution (`$queryRawUnsafe`) and command execution (`$executeRawUnsafe`).
- **Denial-of-Service & Lock Prevention**:
  ```sql
  SET LOCAL statement_timeout = '15s';
  ```
  A strict 15-second cap prevents runaway Cartesian joins or locks from degrading database performance (client requests allow a 25-second HTTP timeout so PostgreSQL timeout errors surface cleanly).
- **Administrative Command Blacklist**: Rejects cluster-level, filesystem, and role-escalation statements (including comment-evaded variants) before execution (`ALTER SYSTEM`, `DROP DATABASE`, `CREATE DATABASE`, `COPY ... PROGRAM`, `pg_read_file`, `pg_read_binary_file`, `pg_write_file`, `pg_ls_dir`, `pg_stat_file`, `pg_terminate_backend`, `pg_cancel_backend`, `pg_reload_conf`, `lo_import`, `lo_export`, `dblink*`, `RESET ROLE`, `SET ROLE`, `SET SESSION AUTHORIZATION`).
- **Safe Data Serialization**:
  - `BigInt` values are serialized to strings.
  - `Date` instances are formatted as ISO 8601 strings.
  - Binary buffers are formatted as hex strings (`\x...`).
- **Performance Capping**: Result payloads are capped at 500 rows per query (returning `truncated: true` when total rows exceed 500) to preserve browser DOM rendering speed and avoid memory pressure.

