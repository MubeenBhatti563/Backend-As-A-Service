# Dashboard data sources

Dashboard product data is loaded from the authenticated Nest API using the
existing API client or a server-side fetch that forwards the session cookie.
Mock fallbacks are not used in the dashboard.

| UI                       | API source                                             | Notes                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account projects         | `GET /project/get-all-project`                         | Includes latest recorded project DB and file usage bytes.                                                                                                                                                |
| Account activity         | `GET /project/activity`                                | Reads persisted activity logs. Empty means no activity is recorded.                                                                                                                                      |
| Account plan and usage   | `GET /plan/my-plan`                                    | Values are from current-period usage records.                                                                                                                                                            |
| Public plan descriptions | `GET /plan/plans`                                      | Prices and limits are read from plan rows.                                                                                                                                                               |
| Project overview         | `GET /project/:id/overview`                            | Reads the last seven daily telemetry records, active tenant-user session counts (`project_user_refresh_tokens`), and live component health probes (PostgreSQL, Tenant Schema, Redis, and S3/MinIO object storage). |
| Project usage            | `GET /project/:id/usage`                               | Owner-checked monthly project usage, current plan quotas, and daily API request records for `/dashboard/projects/:id/usage`. File bytes update as storage files are uploaded/deleted; realtime usage is not tracked yet. |
| Project settings & keys  | `/project/:id/settings`, `/project/:id`, `/project/:id/api-keys*`, `/project/:id/env-vars*`, `/project/:id/{pause,resume,reset-database}` | Owner-checked General Settings, API Credentials (`anon`/`service` key prefixes, creation, regeneration, revocation), AES-256-GCM encrypted secret environment variables, and Danger Zone project lifecycle controls (pause/resume, database reset, project + schema + MinIO object deletion). |
| Project-user Authentication | `/client/:projectId/auth/{signup,signin,refresh,logout,resend-verification,forgot-password,user}`, `/client/:projectId/auth-recovery/{verify-email,reset-password}` | Client auth requires a project anon key, hashes passwords with Argon2id, issues project-scoped 15-minute JWTs, and stores only SHA-256 hashes of rotating 30-day refresh tokens. End-user email verification, password recovery (backed by BullMQ email jobs and `/auth/project-verify-email` / `/auth/project-reset-password`), and the dashboard Auth management UI are implemented. |
| API Endpoints             | `GET/POST/PATCH/DELETE /client/:projectId/data/:tableName` | The tenant REST gateway authenticates `x-api-key`, optionally validates a project-user Bearer JWT, binds both credentials to the route project, applies anon/authenticated RLS or service-role bypass, and counts successful requests in daily project telemetry. The dashboard lists real tables and URLs; its tester accepts anon (`pk_live_`) keys only, omits dashboard cookies, and keeps entered keys in memory. |
| Project API reference     | `GET /project/:id/database`                              | Generates examples using the project's API base URL, project ID, and current table names. Documents CRUD filters, anon-key authentication, and RLS limitations; service keys are explicitly server-only. |
| Project storage           | `/project/:id/storage/{settings,buckets,...}`; `GET /storage/public/:bucketId/:fileId` | Owner-checked project settings and bucket/file APIs backed by PostgreSQL metadata and S3-compatible object storage. Buckets default to private; public buckets allow unauthenticated reads through the API, while writes remain authenticated. Uploads are limited to 50 MiB. |
| Database tables          | `GET /project/:id/database`                            | Counts use exact `COUNT(*)`; storage is PostgreSQL physical relation size.                                                                                                                               |
| Database indexes         | `GET /project/:id/database/indexes`                    | Reads index metadata from PostgreSQL catalogs for the owned project schema; byte totals are exact allocated relation sizes.                                                                              |
| Database ER diagram      | `GET /project/:id/database/relationships`              | Graph of all tables and foreign key relationships with topological layout positions.                                                                                                                     |
| Table rows               | `GET /project/:id/database/tables/:name`               | Exact total count and paginated row data. Sensitive columns are omitted.                                                                                                                                 |
| Table structure          | `GET /project/:id/database/tables/:name/structure`     | Column definitions, primary keys, data types, nullability, unique/foreign key constraints.                                                                                                               |
| Table relationships      | `GET /project/:id/database/tables/:name/relationships` | Directional incoming/outgoing foreign keys and sub-graph ER diagram for a single table.                                                                                                                  |
| Table indexes            | `GET /project/:id/database/tables/:name/indexes`       | Indexes specific to a table, including index method, column list, and allocated size.                                                                                                                    |
| Table RLS policies       | `GET /project/:id/database/tables/:name/policies`      | Row-Level Security status (`relrowsecurity`) and policies defined on the table (`pg_policies`).                                                                                                          |
| SQL Workspace Query      | `POST /project/:id/database/query`                     | Executes SQL statement scoped to the tenant schema and owning tenant role (`SET LOCAL ROLE`, `SET LOCAL search_path`) with a 15-second statement timeout; returns column keys, rows (capped at 500 with `truncated` flag), execution duration, and affected count. |

OAuth provider screens and payment checkout are
intentionally not connected. No Stripe integration is configured. Billing
actions are disabled while checkout is unavailable.

## PostgreSQL size semantics

`pg_total_relation_size` reports allocated physical bytes for a table including
indexes and TOAST storage. It is not the sum of visible row payload bytes. An
empty table may still occupy several 8 KiB PostgreSQL pages, particularly when
an index exists. The database API also returns heap and index bytes separately
for diagnostics. Row counts are exact on database table views; this can cost
more than catalog estimates for large tables, so pagination endpoints should
be preferred over frequent full overview refreshes.

Historical API request graphs use daily telemetry snapshots. Invoices have no
backing events/tables yet; the UI must not present generated values as live
telemetry. Account profile and notification preferences are stored on the
authenticated platform-user record and exposed through the authenticated
`/auth/profile` and `/auth/preferences` endpoints.

## Daily project usage collection

`UsageTelemetryInterceptor` counts successful (`< 400`) HTTP responses with a
`projectId` route parameter. The ID comes from the matched route, not a client
header or body. The backend aggregates counts in Redis by UTC day/project and
flushes them once per minute to `project_usage_daily`; Redis keys expire after
nine days. A Redis lock ensures only one API replica performs a flush/snapshot
at a time. Database bytes are sampled from PostgreSQL relation sizes hourly.
Keep Redis durable and monitored: the short-lived counters are the buffer
before the daily SQL record is updated.

The request graph currently means successful project-scoped HTTP requests to
this API, including dashboard reads and tenant data gateway requests. SDK
requests contribute to the same project request totals; separate per-key SDK
analytics are not available. Database snapshots begin after deployment and
are not retroactively available; the graph fills in as daily telemetry
accumulates.

The project usage endpoint scopes the project lookup to the authenticated
owner. It returns the current UTC calendar month, the owner's active plan
limits, monthly project usage and available daily API request counts. The
dashboard fills missing calendar days with zero for the request chart. Database
usage uses the monthly record when populated, falling back to the latest daily
snapshot. Storage uploads and deletes increment/decrement the monthly project
file-byte total. Realtime usage is not yet measured per project.

## Unavailable dashboard areas

Realtime, Edge Functions, AI Assistant and Logs currently render a shared
"Coming soon" page with planned capabilities; they are not functional service
interfaces yet. Project-user signup/signin and RLS identity are available
through the client auth API. The dashboard Auth page lists real project users
and their details through owner-session-protected project APIs. Owners can
create, verify, disable, delete, or reset user passwords; inspect/revoke
refresh-token sessions; review auth events; and disable public signups. The
database role remains fixed to `authenticated`, with authorization governed by
RLS policies. Email delivery, external providers, and device-level session
metadata are not implemented.
Storage buckets/files are backed by the APIs above; folder management,
fine-grained storage policies, and CDN provider provisioning are not
implemented. Project Settings **General**,
**API Credentials**, and **Danger Zone** are backed by live APIs; remaining
placeholder settings tabs (`Database Auth`, `Storage Rules`, `Team Settings`,
`Security`) stay clearly labeled until implemented. `/help` currently shows
the same reusable unavailable banner.

## Project storage setup and API

The API stores object metadata in PostgreSQL and object bytes in a private
S3-compatible bucket. Local Docker Compose starts MinIO on ports 9000 (S3 API)
and 9001 (console), using the development-only credentials in `.env.example`;
change them outside local development. For an API process running on the host,
set `STORAGE_ENDPOINT=http://127.0.0.1:9000` in `app/api/.env`. Containerized
API processes use `http://minio:9000`. Configure `STORAGE_REGION`,
`STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, and `STORAGE_SECRET_ACCESS_KEY` for
the chosen object-store provider. The service verifies the object-store bucket
at startup and creates it if it does not exist.

After updating the API, apply the schema migration with
`pnpm --filter api exec prisma migrate deploy`. Dashboard storage routes require
the authenticated project-owner session. Bucket names are unique per project;
only empty buckets can be deleted. File uploads stream through the API, accept
one file per request, and enforce a 50 MiB maximum. Downloads are streamed as
attachments with `nosniff` (returning `404` if the underlying object key is missing); object-store credentials and keys are never sent
to the browser. Objects use generated storage keys, while original filenames
are stored only as metadata.

The Storage **Settings & CDN** tab controls per-bucket public-read access and
the project's optional HTTPS CDN base URL and shared-cache TTL (0–86400
seconds). Public access is off by default. Public files are served through
`GET /api/v1/storage/public/:bucketId/:fileId`; uploads and deletes always
require an authenticated project owner. To use a custom domain, configure your
own CDN distribution to forward `/api/v1/storage/public/*` to this API. The app
does not provision CDN services, DNS, or TLS. Making a bucket private does not
purge objects already cached at a CDN, so they may remain available until the
configured TTL expires. Folder management and plan quota enforcement are not
implemented.

The SQL editor's Query History is stored in browser `localStorage` under
`baas_sql_history_<projectId>`, independently for each project and browser. It
keeps at most 50 entries without automatic expiry. The editor's **Clear** action
only clears the current query/results; history entries are removed with their
individual delete buttons or **Clear all**.
