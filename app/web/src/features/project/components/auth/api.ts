import type { ApiResponse } from "@baas/types";
import API_ENDPOINTS from "@/config/endpoints";
import apiClient from "@/lib/api-client";
import type {
  AuthEvent,
  AuthSession,
  AuthSettings,
  AuthUser,
  AuthUserList,
} from "./types";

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

export async function fetchProjectAuthUser(projectId: string, userId: string) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_USER(projectId, userId),
  )) as unknown as ApiResponse<AuthUser>;
  return response.data;
}

export async function createProjectAuthUser(
  projectId: string,
  input: { email: string; password: string },
) {
  const response = (await apiClient.post(
    API_ENDPOINTS.PROJECT.AUTH_USERS(projectId),
    input,
  )) as unknown as ApiResponse<AuthUser>;
  return response.data;
}

export async function updateProjectAuthUser(
  projectId: string,
  userId: string,
  input: { emailVerified?: boolean; disabled?: boolean },
) {
  const response = (await apiClient.patch(
    API_ENDPOINTS.PROJECT.AUTH_USER(projectId, userId),
    input,
  )) as unknown as ApiResponse<AuthUser>;
  return response.data;
}

export async function deleteProjectAuthUser(projectId: string, userId: string) {
  const response = (await apiClient.delete(
    API_ENDPOINTS.PROJECT.AUTH_USER(projectId, userId),
  )) as unknown as ApiResponse<{ deleted: boolean; id: string }>;
  return response.data;
}

export async function resetProjectAuthUserPassword(
  projectId: string,
  userId: string,
  password: string,
) {
  const response = (await apiClient.patch(
    API_ENDPOINTS.PROJECT.AUTH_USER_PASSWORD(projectId, userId),
    { password },
  )) as unknown as ApiResponse<{ updated: boolean; id: string }>;
  return response.data;
}

export async function fetchProjectAuthSettings(projectId: string) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_SETTINGS(projectId),
  )) as unknown as ApiResponse<AuthSettings>;
  return response.data;
}

export async function updateProjectAuthSettings(
  projectId: string,
  input: { allowSignups: boolean; requireEmailVerification: boolean },
) {
  const response = (await apiClient.patch(
    API_ENDPOINTS.PROJECT.AUTH_SETTINGS(projectId),
    input,
  )) as unknown as ApiResponse<AuthSettings>;
  return response.data;
}

export async function fetchProjectAuthSessions(
  projectId: string,
  userId: string,
) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_USER_SESSIONS(projectId, userId),
  )) as unknown as ApiResponse<AuthSession[]>;
  return response.data;
}

export async function revokeProjectAuthSession(
  projectId: string,
  userId: string,
  sessionId: string,
) {
  const response = (await apiClient.delete(
    API_ENDPOINTS.PROJECT.AUTH_USER_SESSION(projectId, userId, sessionId),
  )) as unknown as ApiResponse<{ revoked: boolean; id: string }>;
  return response.data;
}

export async function fetchProjectAuthEvents(
  projectId: string,
  limit = 50,
  userId?: string,
) {
  const response = (await apiClient.get(
    API_ENDPOINTS.PROJECT.AUTH_EVENTS(projectId),
    { params: { limit, ...(userId ? { userId } : {}) } },
  )) as unknown as ApiResponse<AuthEvent[]>;
  return response.data;
}
