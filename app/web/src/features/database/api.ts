import { cookies } from 'next/headers';
import API_ENDPOINTS from '@/config/endpoints';
import type {
  DatabaseIndexesResponse,
  DatabaseOverview,
  RelationshipsData,
  TableDetail,
  TableIndexesResponse,
  TableRelationshipsResponse,
  TableStructureResponse,
  TablePoliciesResponse,
} from './types';

const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3000/api/v1').replace(/\/$/, '');

async function getData<T>(path: string): Promise<T | null> {
  const cookieHeader = (await cookies()).toString();
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new Error('The database API could not be reached. Check that the API server is running, then retry.');
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Database request failed (${response.status}). Retry the request or check your session.`);
  const result = await response.json();
  return result.data as T;
}

export function getDatabaseOverview(projectId: string): Promise<DatabaseOverview | null> {
  return getData<DatabaseOverview>(API_ENDPOINTS.DATABASE.OVERVIEW(projectId));
}

export function getDatabaseIndexes(projectId: string): Promise<DatabaseIndexesResponse | null> {
  return getData<DatabaseIndexesResponse>(API_ENDPOINTS.DATABASE.INDEXES(projectId));
}

export function getDatabaseRelationships(projectId: string): Promise<RelationshipsData | null> {
  return getData<RelationshipsData>(API_ENDPOINTS.DATABASE.RELATIONSHIPS(projectId));
}

export function getTableDetail(projectId: string, tableName: string): Promise<TableDetail | null> {
  return getData<TableDetail>(API_ENDPOINTS.DATABASE.TABLE(projectId, tableName));
}

export function getTableStructure(projectId: string, tableName: string): Promise<TableStructureResponse | null> {
  return getData<TableStructureResponse>(API_ENDPOINTS.DATABASE.TABLE_STRUCTURE(projectId, tableName));
}

export function getTableRelationships(projectId: string, tableName: string): Promise<TableRelationshipsResponse | null> {
  return getData<TableRelationshipsResponse>(API_ENDPOINTS.DATABASE.TABLE_RELATIONSHIPS(projectId, tableName));
}

export function getTableIndexes(projectId: string, tableName: string): Promise<TableIndexesResponse | null> {
  return getData<TableIndexesResponse>(API_ENDPOINTS.DATABASE.TABLE_INDEXES(projectId, tableName));
}

export function getTablePolicies(projectId: string, tableName: string): Promise<TablePoliciesResponse | null> {
  return getData<TablePoliciesResponse>(API_ENDPOINTS.DATABASE.TABLE_POLICIES(projectId, tableName));
}

