import { apiClient } from '@/lib/api-client';
import type {
  AdminNewsDetailResponse,
  AdminNewsListResponse,
  ChangeNewsStatusInput,
  ListAdminNewsParams,
  ListPublicNewsParams,
  NewsWriteInput,
  PublicNewsDetailResponse,
  PublicNewsListResponse,
} from '../types/news.types';

function buildQueryString(entries: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function listPublicNews(params: ListPublicNewsParams): Promise<PublicNewsListResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    post_type: params.post_type,
    sort_by: 'created_at',
    order: 'desc',
  });
  return apiClient.get<PublicNewsListResponse>(`/news${qs}`);
}

export function getPublicNewsDetail(id: string): Promise<PublicNewsDetailResponse> {
  return apiClient.get<PublicNewsDetailResponse>(`/news/${encodeURIComponent(id)}`);
}

export function listAdminNews(params: ListAdminNewsParams): Promise<AdminNewsListResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    status: params.status,
    post_type: params.post_type,
    search: params.search?.trim() || undefined,
  });
  return apiClient.get<AdminNewsListResponse>(`/admin/news${qs}`);
}

export function getAdminNewsDetail(id: string): Promise<AdminNewsDetailResponse> {
  return apiClient.get<AdminNewsDetailResponse>(`/admin/news/${encodeURIComponent(id)}`);
}

export function createAdminNews(input: NewsWriteInput): Promise<AdminNewsDetailResponse> {
  return apiClient.post<AdminNewsDetailResponse>('/admin/news', input);
}

export function updateAdminNews(
  id: string,
  input: NewsWriteInput,
): Promise<AdminNewsDetailResponse> {
  return apiClient.put<AdminNewsDetailResponse>(`/admin/news/${encodeURIComponent(id)}`, input);
}

export function changeAdminNewsStatus(
  id: string,
  input: ChangeNewsStatusInput,
): Promise<AdminNewsDetailResponse> {
  return apiClient.patch<AdminNewsDetailResponse>(
    `/admin/news/${encodeURIComponent(id)}/status`,
    input,
  );
}

export function deleteAdminNews(id: string): Promise<void> {
  return apiClient.delete(`/admin/news/${encodeURIComponent(id)}`);
}
