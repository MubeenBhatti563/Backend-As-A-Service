import API_ENDPOINTS from "@/config/endpoints";
import apiClient from "@/lib/api-client";
import type {
  AddColumnRequest,
  ApiResponse,
  CreateIndexRequest,
  CreateTableRequest,
  RelationshipsData,
  CreatePolicyRequest,
  TablePoliciesResponse,
  ExecuteQueryResult,
} from "@baas/types";
import type { TableDetail } from "./types";

export type {
  AddColumnRequest,
  CreateIndexRequest,
  CreatePolicyRequest,
  ExecuteQueryResult,
};
export type NewTableDefinition = CreateTableRequest;

const { DATABASE } = API_ENDPOINTS;

export async function fetchTablePage(
  projectId: string,
  tableName: string,
  page: number,
  pageSize: number,
  query?: string,
) {
  const params: Record<string, unknown> = { page, pageSize };
  if (query && query.trim()) {
    params.q = query.trim();
  }
  const response = (await apiClient.get(DATABASE.TABLE(projectId, tableName), {
    params,
  })) as unknown as ApiResponse<TableDetail>;
  return response.data;
}

export async function createDatabaseTable(
  projectId: string,
  definition: NewTableDefinition,
) {
  return apiClient.post(DATABASE.TABLES(projectId), definition);
}

export async function dropDatabaseTable(projectId: string, tableName: string) {
  return apiClient.delete(DATABASE.TABLE(projectId, tableName));
}

export async function insertDatabaseRow(
  projectId: string,
  tableName: string,
  values: Record<string, string | null>,
) {
  return apiClient.post(DATABASE.TABLE_ROWS(projectId, tableName), values);
}

export async function updateDatabaseRow(
  projectId: string,
  tableName: string,
  rowId: string,
  values: Record<string, string | null>,
) {
  return apiClient.patch(
    DATABASE.TABLE_ROW(projectId, tableName, rowId),
    values,
  );
}

export async function deleteDatabaseRow(
  projectId: string,
  tableName: string,
  rowId: string,
) {
  return apiClient.delete(DATABASE.TABLE_ROW(projectId, tableName, rowId));
}

export async function deleteDatabaseRows(
  projectId: string,
  tableName: string,
  rowIds: string[],
) {
  return apiClient.post(DATABASE.TABLE_ROWS_DELETE_MANY(projectId, tableName), {
    rowIds,
  });
}

export async function fetchForeignKeyOptions(
  projectId: string,
  tableName: string,
  columnName: string,
) {
  const response = (await apiClient.get(
    DATABASE.TABLE_FK_OPTIONS(projectId, tableName, columnName),
  )) as unknown as ApiResponse<{ values: string[]; limit: number }>;
  return response.data;
}

export async function fetchDatabaseRelationships(projectId: string) {
  const response = (await apiClient.get(
    DATABASE.RELATIONSHIPS(projectId),
  )) as unknown as ApiResponse<RelationshipsData>;
  return response.data;
}

export async function addDatabaseColumn(
  projectId: string,
  tableName: string,
  column: AddColumnRequest,
) {
  return apiClient.post(DATABASE.TABLE_COLUMNS(projectId, tableName), column);
}

export async function dropDatabaseColumn(
  projectId: string,
  tableName: string,
  columnName: string,
) {
  return apiClient.delete(
    DATABASE.TABLE_COLUMN(projectId, tableName, columnName),
  );
}

export async function createDatabaseIndex(
  projectId: string,
  tableName: string,
  index: CreateIndexRequest,
) {
  return apiClient.post(DATABASE.TABLE_INDEXES(projectId, tableName), index);
}

export async function dropDatabaseIndex(
  projectId: string,
  tableName: string,
  indexName: string,
) {
  return apiClient.delete(
    DATABASE.TABLE_INDEX(projectId, tableName, indexName),
  );
}

export interface AddForeignKeyRequest {
  sourceColumn: string;
  targetTable: string;
  targetColumn: string;
  constraintName?: string;
  onDelete: "NO ACTION" | "RESTRICT" | "CASCADE" | "SET NULL";
}

export async function addDatabaseForeignKey(
  projectId: string,
  tableName: string,
  body: AddForeignKeyRequest,
) {
  return apiClient.post(
    DATABASE.TABLE_RELATIONSHIPS(projectId, tableName),
    body,
  );
}

export async function toggleDatabaseTableRls(
  projectId: string,
  tableName: string,
  enabled: boolean,
) {
  const response = (await apiClient.patch(
    DATABASE.TABLE_RLS(projectId, tableName),
    { enabled },
  )) as unknown as ApiResponse<{ tableName: string; rls: string }>;
  return response.data;
}

export async function fetchDatabaseTablePolicies(
  projectId: string,
  tableName: string,
) {
  const response = (await apiClient.get(
    DATABASE.TABLE_POLICIES(projectId, tableName),
  )) as unknown as ApiResponse<TablePoliciesResponse>;
  return response.data;
}

export async function createDatabaseTablePolicy(
  projectId: string,
  tableName: string,
  policy: CreatePolicyRequest,
) {
  return apiClient.post(DATABASE.TABLE_POLICIES(projectId, tableName), policy);
}

export async function dropDatabaseTablePolicy(
  projectId: string,
  tableName: string,
  policyName: string,
) {
  return apiClient.delete(
    DATABASE.TABLE_POLICY(projectId, tableName, policyName),
  );
}

export async function executeDatabaseQuery(projectId: string, sql: string) {
  const response = (await apiClient.post(
    DATABASE.QUERY(projectId),
    { sql },
    { timeout: 25_000 },
  )) as unknown as ApiResponse<ExecuteQueryResult>;
  return response.data;
}
