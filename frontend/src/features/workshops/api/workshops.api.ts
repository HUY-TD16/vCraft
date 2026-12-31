import { apiClient } from '@/lib/api-client';
import type {
  AdminAccountsListResponse,
  AdminResetPasswordInput,
  AdminWorkshopDetailResponse,
  AdminWorkshopsListResponse,
  ChangeWorkshopStatusInput,
  CreateArtisanAccountInput,
  CreatedArtisanAccountResponse,
  ListAdminAccountsParams,
  ListAdminWorkshopsParams,
  ListPublicWorkshopsParams,
  OwnWorkshopResponse,
  PublicWorkshopDetailResponse,
  PublicWorkshopsListResponse,
  ResetPasswordResponse,
  UpdateWorkshopProfileInput,
  UpdateWorkshopVisitorsResponse,
  UploadedImageResponse,
  WorkshopStatusHistoryResponse,
} from '../types/workshop.types';

function buildQueryString(
  entries: Record<string, string | number | boolean | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function listPublicWorkshops(
  params: ListPublicWorkshopsParams,
): Promise<PublicWorkshopsListResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search?.trim() || undefined,
    accepting_visitors: params.accepting_visitors,
  });
  return apiClient.get<PublicWorkshopsListResponse>(`/workshops${qs}`);
}

export function getPublicWorkshopDetail(id: string): Promise<PublicWorkshopDetailResponse> {
  return apiClient.get<PublicWorkshopDetailResponse>(`/workshops/${encodeURIComponent(id)}`);
}

export function getOwnWorkshop(): Promise<OwnWorkshopResponse> {
  return apiClient.get<OwnWorkshopResponse>('/artisan/workshop');
}

export function updateOwnWorkshop(
  input: UpdateWorkshopProfileInput,
): Promise<OwnWorkshopResponse> {
  return apiClient.put<OwnWorkshopResponse>('/artisan/workshop', input);
}

export function updateOwnWorkshopVisitors(
  acceptingVisitors: boolean,
): Promise<UpdateWorkshopVisitorsResponse> {
  return apiClient.patch<UpdateWorkshopVisitorsResponse>('/artisan/workshop/visitors', {
    accepting_visitors: acceptingVisitors,
  });
}

export function uploadWorkshopMediaImage(params: {
  readonly file: File;
  readonly contextType: 'workshop_profile' | 'certificate';
  readonly targetWorkshopId: string;
}): Promise<UploadedImageResponse> {
  const formData = new FormData();
  formData.append('file', params.file);
  formData.append('context_type', params.contextType);
  formData.append('target_workshop_id', params.targetWorkshopId);
  return apiClient.post<UploadedImageResponse>('/media/upload', formData);
}

export function listAdminWorkshops(
  params: ListAdminWorkshopsParams,
): Promise<AdminWorkshopsListResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search?.trim() || undefined,
    status: params.status,
  });
  return apiClient.get<AdminWorkshopsListResponse>(`/admin/workshops${qs}`);
}

export function getAdminWorkshopDetail(id: string): Promise<AdminWorkshopDetailResponse> {
  return apiClient.get<AdminWorkshopDetailResponse>(`/admin/workshops/${encodeURIComponent(id)}`);
}

export function getAdminWorkshopStatusHistory(
  id: string,
  page = 1,
  limit = 20,
): Promise<WorkshopStatusHistoryResponse> {
  const qs = buildQueryString({ page, limit });
  return apiClient.get<WorkshopStatusHistoryResponse>(
    `/admin/workshops/${encodeURIComponent(id)}/status-history${qs}`,
  );
}

export function changeAdminWorkshopStatus(
  id: string,
  input: ChangeWorkshopStatusInput,
): Promise<AdminWorkshopDetailResponse> {
  return apiClient.patch<AdminWorkshopDetailResponse>(
    `/admin/workshops/${encodeURIComponent(id)}/status`,
    input,
  );
}

export function listAdminAccounts(
  params: ListAdminAccountsParams,
): Promise<AdminAccountsListResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search?.trim() || undefined,
    role: params.role,
  });
  return apiClient.get<AdminAccountsListResponse>(`/admin/accounts${qs}`);
}

export function createArtisanAccount(
  input: CreateArtisanAccountInput,
): Promise<CreatedArtisanAccountResponse> {
  return apiClient.post<CreatedArtisanAccountResponse>('/admin/accounts/artisan', input);
}

export function resetAccountPassword(
  accountId: string,
  input: AdminResetPasswordInput,
): Promise<ResetPasswordResponse> {
  return apiClient.post<ResetPasswordResponse>(
    `/admin/accounts/${encodeURIComponent(accountId)}/reset-password`,
    input,
  );
}
