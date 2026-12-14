import type { ApiResponse } from "@baas/types";
import API_ENDPOINTS from "@/config/endpoints";
import apiClient from "@/lib/api-client";
import type { AuthUser, AuthUserList } from "./types";

export async function fetchProjectAuthUsers(
  projectId: string,
  options: { q?: string; limit?: number; offset?: number } = {},
) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_USERS(projectId),
    {
      params: {
        limit: options.limit ?? 25,
        offset: options.offset ?? 0,
        ...(options.q ? { q: options.q } : {}),
      },
    },
  )) as unknown as ApiResponse<AuthUserList>;
  return response.data;
}

export async function fetchProjectAuthUser(
  projectId: string,
  userId: string,
) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_USER(projectId, userId),
  )) as unknown as ApiResponse<AuthUser>;
  return response.data;
}
