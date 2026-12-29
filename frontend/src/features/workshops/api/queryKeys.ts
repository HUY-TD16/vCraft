import type {
  ListAdminAccountsParams,
  ListAdminWorkshopsParams,
  ListPublicWorkshopsParams,
} from '../types/workshop.types';

export const workshopsQueryKeys = {
  all: ['workshops'] as const,
  publicList: (params: ListPublicWorkshopsParams) => ['workshops', 'public', 'list', params] as const,
  publicDetail: (id: string) => ['workshops', 'public', 'detail', id] as const,
  own: () => ['workshops', 'own'] as const,
  adminList: (params: ListAdminWorkshopsParams) => ['workshops', 'admin', 'list', params] as const,
  adminDetail: (id: string) => ['workshops', 'admin', 'detail', id] as const,
  adminStatusHistory: (id: string, page: number) =>
    ['workshops', 'admin', 'status-history', id, page] as const,
  adminAccounts: (params: ListAdminAccountsParams) =>
    ['workshops', 'admin', 'accounts', params] as const,
};
