export const catalogQueryKeys = {
  all: ['catalog'] as const,
  adminCategories: (page: number, limit: number) =>
    ['catalog', 'admin-categories', { page, limit }] as const,
};
