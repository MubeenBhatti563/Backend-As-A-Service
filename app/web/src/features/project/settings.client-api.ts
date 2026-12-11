import API_ENDPOINTS from "@/config/endpoints";
import apiClient from "@/lib/api-client";
import type {
  ApiResponse,
  CreateProjectApiKeyInput,
  CreateProjectApiKeyResponse,
  CreateProjectEnvVarInput,
  OverviewProjectStatus,
  ProjectEnvVarItem,
  ProjectSettingsData,
  RegenerateProjectApiKeysResponse,
  UpdateProjectEnvVarInput,
  UpdateProjectSettingsInput,
} from "@baas/types";

const { PROJECT } = API_ENDPOINTS;

export async function fetchProjectSettings(projectId: string) {
  const response = (await apiClient.get(
    PROJECT.SETTINGS(projectId),
  )) as unknown as ApiResponse<ProjectSettingsData>;
  return response.data;
}

export async function updateProjectSettings(
  projectId: string,
  payload: UpdateProjectSettingsInput,
) {
  const response = (await apiClient.patch(
    PROJECT.BY_ID(projectId),
    payload,
  )) as unknown as ApiResponse<{
    id: string;
    name: string;
    description: string | null;
    region: string;
    status: OverviewProjectStatus;
  }>;
  return response.data;
}

export async function regenerateProjectApiKeys(projectId: string) {
  const response = (await apiClient.post(
    PROJECT.REGENERATE_API_KEYS(projectId),
  )) as unknown as ApiResponse<RegenerateProjectApiKeysResponse>;
  return response.data;
}

export async function createProjectApiKey(
  projectId: string,
  payload: CreateProjectApiKeyInput,
) {
  const response = (await apiClient.post(
    PROJECT.API_KEYS(projectId),
    payload,
  )) as unknown as ApiResponse<CreateProjectApiKeyResponse>;
  return response.data;
}

export async function revokeProjectApiKey(projectId: string, keyId: string) {
  const response = (await apiClient.delete(
    PROJECT.REVOKE_API_KEY(projectId, keyId),
  )) as unknown as ApiResponse<{ revoked: boolean; id: string }>;
  return response.data;
}

export async function createProjectEnvVar(
  projectId: string,
  payload: CreateProjectEnvVarInput,
) {
  const response = (await apiClient.post(
    PROJECT.ENV_VARS(projectId),
    payload,
  )) as unknown as ApiResponse<ProjectEnvVarItem>;
  return response.data;
}

export async function updateProjectEnvVar(
  projectId: string,
  envId: string,
  payload: UpdateProjectEnvVarInput,
) {
  const response = (await apiClient.patch(
    PROJECT.ENV_VAR(projectId, envId),
    payload,
  )) as unknown as ApiResponse<ProjectEnvVarItem>;
  return response.data;
}

export async function deleteProjectEnvVar(projectId: string, envId: string) {
  const response = (await apiClient.delete(
    PROJECT.ENV_VAR(projectId, envId),
  )) as unknown as ApiResponse<{ deleted: boolean; id: string }>;
  return response.data;
}

export async function pauseProject(projectId: string) {
  const response = (await apiClient.post(
    PROJECT.PAUSE(projectId),
  )) as unknown as ApiResponse<{ id: string; status: "paused" }>;
  return response.data;
}

export async function resumeProject(projectId: string) {
  const response = (await apiClient.post(
    PROJECT.RESUME(projectId),
  )) as unknown as ApiResponse<{ id: string; status: "active" }>;
  return response.data;
}

export async function resetProjectDatabase(projectId: string) {
  const response = (await apiClient.post(
    PROJECT.RESET_DATABASE(projectId),
  )) as unknown as ApiResponse<{ reset: boolean; droppedTables: number }>;
  return response.data;
}

export async function deleteProject(projectId: string) {
  const response = (await apiClient.delete(
    PROJECT.BY_ID(projectId),
  )) as unknown as ApiResponse<{ deleted: boolean; id: string }>;
  return response.data;
}
