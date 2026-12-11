import { cache } from "react";
import { cookies } from "next/headers";
import API_ENDPOINTS from "@/config/endpoints";
import type {
  ProjectOverviewData,
  ProjectSettingsData,
  ProjectUsageData,
} from "@baas/types";

// Server Components run inside the web container in Docker, where localhost is
// the web container itself. Keep the browser URL public, and use the internal
// service URL for server-to-server requests when one is configured.
const API_BASE = (
  process.env.API_INTERNAL_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://127.0.0.1:3000/api/v1"
).replace(/\/$/, "");

/** Authenticated, request-deduplicated project overview fetch for Server Components. */
export const getProjectOverview = cache(
  async (projectId: string): Promise<ProjectOverviewData | null> => {
    const cookieHeader = (await cookies()).toString();
    let response: Response;
    try {
      response = await fetch(
        `${API_BASE}${API_ENDPOINTS.PROJECT.OVERVIEW(projectId)}`,
        {
          headers: cookieHeader ? { cookie: cookieHeader } : undefined,
          cache: "no-store",
        },
      );
    } catch {
      throw new Error(
        "The project API could not be reached. Check the API server and retry.",
      );
    }
    if (response.status === 404) return null;
    const body = (await response.json()) as {
      data?: ProjectOverviewData;
      message?: string;
    };
    if (!response.ok)
      throw new Error(
        body.message ?? `Project request failed (${response.status}).`,
      );
    if (!body.data)
      throw new Error("The project API returned an invalid overview response.");
    return body.data;
  },
);

/** Authenticated project usage with current-month and daily telemetry. */
export const getProjectUsage = cache(
  async (projectId: string): Promise<ProjectUsageData | null> => {
    const cookieHeader = (await cookies()).toString();
    let response: Response;
    try {
      response = await fetch(
        `${API_BASE}${API_ENDPOINTS.PROJECT.USAGE(projectId)}`,
        {
          headers: cookieHeader ? { cookie: cookieHeader } : undefined,
          cache: "no-store",
        },
      );
    } catch {
      throw new Error(
        "The project API could not be reached. Check the API server and retry.",
      );
    }
    if (response.status === 404) return null;
    const body = (await response.json()) as {
      data?: ProjectUsageData;
      message?: string;
    };
    if (!response.ok)
      throw new Error(
        body.message ?? `Project request failed (${response.status}).`,
      );
    if (!body.data)
      throw new Error("The project API returned an invalid usage response.");
    return body.data;
  },
);

/** Authenticated project settings, active API key prefixes, and env var metadata. */
export const getProjectSettings = cache(
  async (projectId: string): Promise<ProjectSettingsData | null> => {
    const cookieHeader = (await cookies()).toString();
    let response: Response;
    try {
      response = await fetch(
        `${API_BASE}${API_ENDPOINTS.PROJECT.SETTINGS(projectId)}`,
        {
          headers: cookieHeader ? { cookie: cookieHeader } : undefined,
          cache: "no-store",
        },
      );
    } catch {
      throw new Error(
        "The project API could not be reached. Check the API server and retry.",
      );
    }
    if (response.status === 404) return null;
    const body = (await response.json()) as {
      data?: ProjectSettingsData;
      message?: string;
    };
    if (!response.ok)
      throw new Error(
        body.message ?? `Project settings request failed (${response.status}).`,
      );
    if (!body.data)
      throw new Error(
        "The project API returned an invalid settings response.",
      );
    return body.data;
  },
);
