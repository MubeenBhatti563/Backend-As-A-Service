// config/routes.ts
// ONE place for every link and Next.js App Router path in the web app.
// Change a value here and every nav item, button, and footer link updates.

const enc = (value: string) => encodeURIComponent(value);

/** ids of the on-page sections (used both as `id=` and as `#hash` links) */
export const SECTION_IDS = {
  top: "top",
  features: "features",
  workflow: "workflow",
  architecture: "architecture",
  examples: "examples",
  security: "security",
  pricing: "pricing",
  faq: "faq",
  footer: "footer",
} as const;

export type SectionId = (typeof SECTION_IDS)[keyof typeof SECTION_IDS];

export const anchor = (id: SectionId) => `#${id}` as const;

/**
 * Pages that do not exist yet point at the footer, exactly like the original
 * design. When a page ships, replace its value with the real path,
 * e.g.  about: "/about"  — nothing else needs to change.
 */
const NOT_BUILT_YET = anchor(SECTION_IDS.footer);

export const ROUTES = {
  /* on-page sections */
  home: "/",
  features: anchor(SECTION_IDS.features),
  workflow: anchor(SECTION_IDS.workflow),
  architecture: anchor(SECTION_IDS.architecture),
  security: anchor(SECTION_IDS.security),
  pricing: anchor(SECTION_IDS.pricing),

  /* docs */
  docs: anchor(SECTION_IDS.examples),
  sdkReference: anchor(SECTION_IDS.examples),
  apiSpecs: `${(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1").replace(/\/$/, "")}/docs`,
  status: "/dashboard/projects",

  /* auth / conversion */
  signIn: "/auth/login",
  deployFree: "/auth/register",
  signUp: "/auth/register",
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  verifyEmail: "/auth/verify-email",
  sessionExpired: "/auth/session-expired",
  contactSales: anchor(SECTION_IDS.top), // → "/contact"

  /* company + legal */
  about: NOT_BUILT_YET, // → "/about"
  careers: NOT_BUILT_YET, // → "/careers"
  terms: NOT_BUILT_YET, // → "/terms"
  privacy: NOT_BUILT_YET, // → "/privacy"
  sla: NOT_BUILT_YET, // → "/sla"
  compliance: NOT_BUILT_YET, // → "/compliance"

  /* Dashboard & top-level app pages */
  dashboardOverview: "/dashboard",
  dashboard: "/dashboard/projects",
  help: "/help",
  upgrade: "/upgrade",
} as const;

/** External links for repository and community channels. */
export const EXTERNAL_LINKS = {
  github: "https://github.com/MubeenBhatti563/Backend-As-A-Service",
  twitter: "https://github.com/MubeenBhatti563/Backend-As-A-Service",
  x: "https://github.com/MubeenBhatti563/Backend-As-A-Service",
} as const;

// Every link used by the account screens lives here – change a route in one place.
export const ACCOUNT_ROUTES = {
  home: "/",
  dashboard: "/dashboard",
  projects: "/dashboard/projects",
  usage: "/dashboard/billing",
  billing: "/dashboard/billing",
  upgrade: "/upgrade",
  settings: "/dashboard/settings",
  newProject: "/dashboard/projects/new",
  docs: "/docs",
  help: "/help",
  quickstart: "/docs/quickstart",
  project: (id: string) => `/dashboard/projects/${enc(id)}`,
} as const;

export const DATABASE_ROUTES = {
  base: (projectId: string) => `/dashboard/projects/${enc(projectId)}/database`,
  sqlEditor: (projectId: string) =>
    `/dashboard/projects/${enc(projectId)}/database/sql-editor`,
  indexes: (projectId: string) =>
    `/dashboard/projects/${enc(projectId)}/database/indexes`,
  relationships: (projectId: string) =>
    `/dashboard/projects/${enc(projectId)}/database/relationships`,
  tables: (projectId: string) =>
    `/dashboard/projects/${enc(projectId)}/database/tables`,
  tableDetail: (projectId: string, tableName: string) =>
    `/dashboard/projects/${enc(projectId)}/database/tables/${enc(tableName)}`,
  tableSection: (
    projectId: string,
    tableName: string,
    section: "" | "structure" | "relationships" | "indexes" | "policies",
  ) =>
    `/dashboard/projects/${enc(projectId)}/database/tables/${enc(tableName)}${section ? `/${section}` : ""}`,
} as const;

export const STORAGE_ROUTES = {
  buckets: (projectId: string) =>
    `/dashboard/projects/${enc(projectId)}/storage`,
  bucket: (projectId: string, bucketId: string) =>
    `/dashboard/projects/${enc(projectId)}/storage/${enc(bucketId)}`,
} as const;

export const PROJECT_WORKSPACE_ROUTES = {
  forProject: (projectId: string) => {
    const base = ACCOUNT_ROUTES.project(projectId);
    return {
      overview: base,
      database: DATABASE_ROUTES.base(projectId),
      sqlEditor: DATABASE_ROUTES.sqlEditor(projectId),
      databaseIndexes: DATABASE_ROUTES.indexes(projectId),
      databaseRelationships: DATABASE_ROUTES.relationships(projectId),
      databaseTables: DATABASE_ROUTES.tables(projectId),
      databaseTable: (tableName: string) =>
        DATABASE_ROUTES.tableDetail(projectId, tableName),
      auth: `${base}/auth`,
      authUser: (userId: string) => `${base}/auth/${enc(userId)}`,
      apiEndpoints: `${base}/api-endpoints`,
      storage: STORAGE_ROUTES.buckets(projectId),
      storageBucket: (bucketId: string) =>
        STORAGE_ROUTES.bucket(projectId, bucketId),
      realtime: `${base}/realtime`,
      functions: `${base}/functions`,
      ai: `${base}/ai`,
      logs: `${base}/logs`,
      usage: `${base}/usage`,
      settings: `${base}/settings`,
      settingsSection: (section: string) => `${base}/settings/${enc(section)}`,
      settingsDangerZone: `${base}/settings/danger-zone`,
      section: (section: string) => `${base}/${enc(section)}`,
      // legacy table aliases mapped under [id]/tables
      legacyTables: `${base}/tables`,
      legacyTable: (tableId: string) => `${base}/tables/${enc(tableId)}`,
    } as const;
  },
} as const;

// The 3 onboarding steps. The sidebar renders this list and the step badge reads its length.
export const ONBOARDING_STEPS = [
  {
    id: "welcome",
    title: "Welcome to BaaS",
    description: "Get started with your instance",
  },
  {
    id: "project",
    title: "Create First Project",
    description: "Define your backend workspace",
  },
  {
    id: "sdk",
    title: "Connect Client SDK",
    description: "Download configuration schemas",
  },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

export const ONBOARDING_ROUTES = {
  home: "/",
  welcome: "/dashboard/projects/new",
  createProject: "/dashboard/projects/new/project",
  initializing: "/dashboard/projects/new/initializing",
  connectSdk: "/dashboard/projects/new/sdk",
  docs: "/docs",
  dashboard: "/dashboard/projects",
  supportEmail: "support@devstack.com",
} as const;
