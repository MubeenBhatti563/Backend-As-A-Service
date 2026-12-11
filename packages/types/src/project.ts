export interface CreateProjectInput {
  name: string;
  description?: string;
  region: string;
}

export interface ProjectData {
  name: string;
  id: string;
  createdAt: Date;
  updatedAt: Date;
  schemaName: string;
  description: string | null;
  deploymentRegion: string;
  status: "ACTIVE" | "PAUSED" | "PENDING";
  ownerId: string;
  /** Latest recorded project usage; decimal strings preserve byte precision. */
  dbBytes?: string;
  fileBytes?: string;
}

export interface CreateProjectResponse {
  project: ProjectData;
  keys: {
    anon: string;
    service: string;
  };
}

export interface ActivityLogData {
  id: string;
  userId: string;
  projectId: string | null;
  projectName: string | null;
  type:
    | "PROJECT_CREATED"
    | "PROJECT_UPDATED"
    | "PROJECT_PAUSED"
    | "PROJECT_RESUMED"
    | "API_KEY_CREATED"
    | "API_KEY_REVOKED";
  description: string;
  metadata?: unknown;
  createdAt: string;
}

export type OverviewProjectStatus = "active" | "paused" | "pending";
export type ProjectStatus = OverviewProjectStatus;
export type StatTone = "success" | "info";
export type ActivityIconKey = "user" | "database" | "function";
export type HealthStatus = "operational" | "degraded" | "down";

export interface ProjectInfo {
  id: string;
  name: string;
  identifier: string;
  region: string;
  regionCode: string;
  status: OverviewProjectStatus;
  createdAt: string;
}

export interface ProjectOption {
  id: string;
  name: string;
}

export interface StatMetric {
  key: string;
  label: string;
  value: string;
  change: string;
  tone?: StatTone;
  hideOnMobile?: boolean;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSeries {
  title: string;
  mobileTitle?: string;
  unit: string;
  color: "primary" | "secondary";
  points: ChartPoint[];
  hideOnMobile?: boolean;
}

export interface OverviewActivityEvent {
  id: string;
  icon: ActivityIconKey;
  title: string;
  detail: string;
  time: string;
}
export type ActivityEvent = OverviewActivityEvent;

export interface ServiceHealth {
  id: string;
  name: string;
  status: HealthStatus;
}

export interface ProjectOverviewData {
  project: ProjectInfo;
  projects: ProjectOption[];
  user: { email: string };
  stats: StatMetric[];
  charts: ChartSeries[];
  activity: OverviewActivityEvent[];
  health: ServiceHealth[];
}

export interface ProjectUsageData {
  project: {
    id: string;
    name: string;
    status: OverviewProjectStatus;
  };
  period: {
    start: string;
    end: string;
  };
  plan: {
    name: string;
    apiRequestsMonthly: string | null;
    dbStorageBytes: string | null;
    fileStorageBytes: string | null;
    maxRealtimeConnections: number | null;
  };
  usage: {
    apiRequests: string;
    dbBytes: string;
    fileBytes: string;
    peakRealtimeConns: number;
  };
  daily: Array<{
    day: string;
    apiRequests: string;
  }>;
  updatedAt: string | null;
}

export type ProjectApiKeyRole = "anon" | "service";
export type ProjectEnvVisibility = "Secret" | "Public";

export interface ProjectApiKeyItem {
  id: string;
  name: string;
  role: ProjectApiKeyRole;
  keyPrefix: string;
  maskedKey: string;
  status: "ACTIVE" | "PAUSED" | "PENDING";
  lastUsedAt: string | null;
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface ProjectEnvVarItem {
  id: string;
  name: string;
  value: string;
  visibility: ProjectEnvVisibility;
  updatedAt: string;
}

export interface ProjectSettingsData {
  project: {
    id: string;
    name: string;
    description: string | null;
    region: string;
    status: OverviewProjectStatus;
    schemaName: string;
    createdAt: string;
  };
  endpointUrl: string;
  apiKeys: ProjectApiKeyItem[];
  envVars: ProjectEnvVarItem[];
}

export interface CreateProjectApiKeyInput {
  name: string;
  role: ProjectApiKeyRole;
}

export interface CreateProjectApiKeyResponse {
  apiKey: ProjectApiKeyItem;
  rawKey: string;
}

export interface RegenerateProjectApiKeysResponse {
  anon: string;
  service: string;
  apiKeys: ProjectApiKeyItem[];
}

export interface UpdateProjectSettingsInput {
  name?: string;
  description?: string;
}

export interface CreateProjectEnvVarInput {
  name: string;
  value: string;
  visibility: ProjectEnvVisibility;
}

export interface UpdateProjectEnvVarInput {
  name?: string;
  value?: string;
  visibility?: ProjectEnvVisibility;
}
