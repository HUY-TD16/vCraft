import type { ListAdminNewsParams, ListPublicNewsParams } from '../types/news.types';

export const communityQueryKeys = {
  all: ['community'] as const,
  publicList: (params: ListPublicNewsParams) => ['community', 'public', 'list', params] as const,
  publicDetail: (id: string) => ['community', 'public', 'detail', id] as const,
  adminList: (params: ListAdminNewsParams) => ['community', 'admin', 'list', params] as const,
  adminDetail: (id: string) => ['community', 'admin', 'detail', id] as const,
};
