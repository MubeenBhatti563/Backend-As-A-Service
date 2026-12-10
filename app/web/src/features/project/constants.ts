import API_ENDPOINTS from "@/config/endpoints";
import {
  ACCOUNT_ROUTES,
  PROJECT_WORKSPACE_ROUTES,
  ROUTES,
} from "@/config/routes";

export const PROJECT_ROUTES = {
  accountHome: ACCOUNT_ROUTES.projects,
  docs: ROUTES.docs,
  support: ACCOUNT_ROUTES.help,
  profile: ACCOUNT_ROUTES.settings,
  login: ROUTES.signIn,
  /** Everything under /dashboard/projects/[id]. */
  forProject: (id: string) => {
    const routes = PROJECT_WORKSPACE_ROUTES.forProject(id);
    return {
      overview: routes.overview,
      database: routes.database,
      auth: routes.auth,
      apiEndpoints: routes.apiEndpoints,
      storage: routes.storage,
      realtime: routes.realtime,
      functions: routes.functions,
      ai: routes.ai,
      logs: routes.logs,
      usage: routes.usage,
      settings: routes.settings,
      // quick-start shortcuts
      createTable: routes.database,
      addUser: `${routes.auth}/users/new`,
      uploadFile: `${routes.storage}/upload`,
      createFunction: `${routes.functions}/new`,
      sqlEditor: routes.sqlEditor,
      generateWithAi: routes.ai,
    } as const;
  },
} as const;

export const PROJECT_COMING_SOON_SECTIONS = [
  {
    slug: "realtime",
    key: "realtime",
    title: "Realtime",
    description:
      "Monitor live database changes and configure realtime subscriptions.",
    highlights: [
      "Inspect active channels and connections",
      "Configure table change subscriptions",
      "Review realtime connection usage",
    ],
  },
  {
    slug: "functions",
    key: "functions",
    title: "Edge Functions",
    description:
      "Build, deploy, and observe server-side functions for your project.",
    highlights: [
      "Create and deploy TypeScript functions",
      "Manage environment variables and secrets",
      "Inspect invocation logs and status",
    ],
  },
  {
    slug: "ai",
    key: "ai",
    title: "AI Assistant",
    description:
      "Use guided AI tools to design schemas and accelerate backend setup.",
    highlights: [
      "Generate database schemas from prompts",
      "Review suggested tables and relationships",
      "Apply changes after reviewing a plan",
    ],
  },
  {
    slug: "logs",
    key: "logs",
    title: "Logs",
    description:
      "Search project activity and troubleshoot API and service events.",
    highlights: [
      "Filter events by time and severity",
      "Inspect API request outcomes",
      "Trace project changes and activity",
    ],
  },
] as const;

/** Called by the user menu. Replace with your own auth call. */
export const LOGOUT_ENDPOINT = `/api/v1${API_ENDPOINTS.AUTH.LOGOUT}`;
