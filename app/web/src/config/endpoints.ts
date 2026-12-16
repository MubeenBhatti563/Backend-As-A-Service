// config/endpoints.ts
// ─────────────────────────────────────────────────────────────────────────────
// Single source of truth for every API endpoint the web app communicates with.
// All paths are relative to the `baseURL` configured in `lib/api-client.ts`
// (e.g. http://localhost:3000/api/v1).
//
// Usage:  import { API_ENDPOINTS } from '@/config/endpoints';
//         apiClient.post(API_ENDPOINTS.AUTH.LOGIN, payload);
// ─────────────────────────────────────────────────────────────────────────────

const enc = (value: string) => encodeURIComponent(value);

export const API_ENDPOINTS = {
  // ── Health ────────────────────────────────────────────────────────────────
  HEALTH: {
    CHECK: "/",
  },

  // ── Auth ──────────────────────────────────────────────────────────────────
  AUTH: {
    REGISTER: "/auth/register",
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    LOGOUT_ALL: "/auth/logout-all",
    DELETE_ACCOUNT: "/auth/delete-account",
    ME: "/auth/me",
    PROFILE: "/auth/profile",
    PREFERENCES: "/auth/preferences",
    VERIFY_EMAIL: "/auth/verify-email",
    RESEND_VERIFICATION: "/auth/resend-verification",
    FORGOT_PASSWORD: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
    CHANGE_PASSWORD: "/auth/change-password",
    HEARTBEAT: "/auth/heartbeat",
    GET_ALL_SESSION: "/auth/get-sessions",
    REVOKE_SESSION: (id: string) => `/auth/revoke-session/${enc(id)}`,
    REVOKE_OTHER_SESSIONS: "/auth/revoke-other-sessions",
  },
  PROJECT_USER_AUTH: {
    VERIFY_EMAIL: (projectId: string) =>
      `/client/${enc(projectId)}/auth-recovery/verify-email`,
    RESET_PASSWORD: (projectId: string) =>
      `/client/${enc(projectId)}/auth-recovery/reset-password`,
  },

  // ── Projects ──────────────────────────────────────────────────────────────
  PROJECT: {
    CREATE: "/project/create-project",
    GET_ALL: "/project/get-all-project",
    ACTIVITY: "/project/activity",
    BY_ID: (id: string) => `/project/${enc(id)}`,
    OVERVIEW: (id: string) => `/project/${enc(id)}/overview`,
    USAGE: (id: string) => `/project/${enc(id)}/usage`,
    SETTINGS: (id: string) => `/project/${enc(id)}/settings`,
    AUTH_USERS: (id: string) => `/project/${enc(id)}/auth/users`,
    AUTH_USER: (id: string, userId: string) =>
      `/project/${enc(id)}/auth/users/${enc(userId)}`,
    AUTH_USER_PASSWORD: (id: string, userId: string) =>
      `/project/${enc(id)}/auth/users/${enc(userId)}/password`,
    AUTH_SETTINGS: (id: string) => `/project/${enc(id)}/auth/users/settings`,
    AUTH_EVENTS: (id: string) => `/project/${enc(id)}/auth/users/events`,
    AUTH_USER_SESSIONS: (id: string, userId: string) =>
      `/project/${enc(id)}/auth/users/${enc(userId)}/sessions`,
    AUTH_USER_SESSION: (id: string, userId: string, sessionId: string) =>
      `/project/${enc(id)}/auth/users/${enc(userId)}/sessions/${enc(sessionId)}`,
    API_KEYS: (id: string) => `/project/${enc(id)}/api-keys`,
    REGENERATE_API_KEYS: (id: string) =>
      `/project/${enc(id)}/api-keys/regenerate`,
    REVOKE_API_KEY: (id: string, keyId: string) =>
      `/project/${enc(id)}/api-keys/${enc(keyId)}`,
    ENV_VARS: (id: string) => `/project/${enc(id)}/env-vars`,
    ENV_VAR: (id: string, envId: string) =>
      `/project/${enc(id)}/env-vars/${enc(envId)}`,
    PAUSE: (id: string) => `/project/${enc(id)}/pause`,
    RESUME: (id: string) => `/project/${enc(id)}/resume`,
    RESET_DATABASE: (id: string) => `/project/${enc(id)}/reset-database`,
  },

  // ── Plans ─────────────────────────────────────────────────────────────────
  PLAN: {
    MY_PLAN: "/plan/my-plan",
    ALL_PLANS: "/plan/plans",
  },

  // ── Project Database & SQL Editor ─────────────────────────────────────────
  DATABASE: {
    OVERVIEW: (projectId: string) => `/project/${enc(projectId)}/database`,
    INDEXES: (projectId: string) =>
      `/project/${enc(projectId)}/database/indexes`,
    RELATIONSHIPS: (projectId: string) =>
      `/project/${enc(projectId)}/database/relationships`,
    QUERY: (projectId: string) => `/project/${enc(projectId)}/database/query`,
    TABLES: (projectId: string) => `/project/${enc(projectId)}/database/tables`,
    TABLE: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}`,
    TABLE_ROWS: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/rows`,
    TABLE_ROW: (projectId: string, tableName: string, rowId: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/rows/${enc(rowId)}`,
    TABLE_ROWS_DELETE_MANY: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/rows/delete-many`,
    TABLE_FK_OPTIONS: (
      projectId: string,
      tableName: string,
      columnName: string,
    ) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/foreign-key-options/${enc(columnName)}`,
    TABLE_STRUCTURE: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/structure`,
    TABLE_COLUMNS: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/columns`,
    TABLE_COLUMN: (projectId: string, tableName: string, columnName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/columns/${enc(columnName)}`,
    TABLE_RELATIONSHIPS: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/relationships`,
    TABLE_INDEXES: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/indexes`,
    TABLE_INDEX: (projectId: string, tableName: string, indexName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/indexes/${enc(indexName)}`,
    TABLE_RLS: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/rls`,
    TABLE_POLICIES: (projectId: string, tableName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/policies`,
    TABLE_POLICY: (projectId: string, tableName: string, policyName: string) =>
      `/project/${enc(projectId)}/database/tables/${enc(tableName)}/policies/${enc(policyName)}`,
  },

  // ── Project Storage & MinIO ───────────────────────────────────────────────
  STORAGE: {
    SETTINGS: (projectId: string) =>
      `/project/${enc(projectId)}/storage/settings`,
    BUCKETS: (projectId: string) =>
      `/project/${enc(projectId)}/storage/buckets`,
    BUCKET: (projectId: string, bucketId: string) =>
      `/project/${enc(projectId)}/storage/buckets/${enc(bucketId)}`,
    BUCKET_ACCESS: (projectId: string, bucketId: string) =>
      `/project/${enc(projectId)}/storage/buckets/${enc(bucketId)}/access`,
    FILES: (projectId: string, bucketId: string) =>
      `/project/${enc(projectId)}/storage/buckets/${enc(bucketId)}/files`,
    FILE: (projectId: string, bucketId: string, fileId: string) =>
      `/project/${enc(projectId)}/storage/buckets/${enc(bucketId)}/files/${enc(fileId)}`,
    FILE_DOWNLOAD: (projectId: string, bucketId: string, fileId: string) =>
      `/project/${enc(projectId)}/storage/buckets/${enc(bucketId)}/files/${enc(fileId)}/download`,
    PUBLIC_FILE: (bucketId: string, fileId: string) =>
      `/storage/public/${enc(bucketId)}/${enc(fileId)}`,
  },
} as const;

export default API_ENDPOINTS;
