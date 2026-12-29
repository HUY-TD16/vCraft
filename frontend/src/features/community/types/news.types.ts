export const NEWS_POST_TYPES = [
  'material',
  'power_schedule',
  'support_policy',
  'announcement',
] as const;

export type NewsPostType = (typeof NEWS_POST_TYPES)[number];

export const NEWS_POST_STATUSES = ['draft', 'published'] as const;

export type NewsPostStatus = (typeof NEWS_POST_STATUSES)[number];

export interface PublicNewsSummary {
  readonly id: string;
  readonly title: string;
  readonly post_type: NewsPostType;
  readonly status: NewsPostStatus;
  readonly published_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface PublicNewsDetail extends PublicNewsSummary {
  readonly content: string;
}

export interface AdminNewsItem extends PublicNewsDetail {
  readonly created_by: string;
  readonly updated_by: string | null;
}

export interface ListPublicNewsParams {
  readonly page: number;
  readonly limit: number;
  readonly post_type?: NewsPostType;
}

export interface ListAdminNewsParams {
  readonly page: number;
  readonly limit: number;
  readonly status?: NewsPostStatus;
  readonly post_type?: NewsPostType;
  readonly search?: string;
}

export interface NewsWriteInput {
  readonly title: string;
  readonly content: string;
  readonly post_type: NewsPostType;
}

export interface ChangeNewsStatusInput {
  readonly status: NewsPostStatus;
}

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total_records: number;
  readonly total_pages: number;
}

export interface PublicNewsListResponse {
  readonly data: readonly PublicNewsSummary[];
  readonly pagination: PaginationMeta;
}

export interface PublicNewsDetailResponse {
  readonly data: PublicNewsDetail;
}

export interface AdminNewsListResponse {
  readonly data: readonly AdminNewsItem[];
  readonly pagination: PaginationMeta;
}

export interface AdminNewsDetailResponse {
  readonly data: AdminNewsItem;
}
