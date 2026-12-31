import type { ArtisanProductFilters, PublicProductFilters } from '../types/product.types';

export const catalogQueryKeys = {
  all: ['catalog'] as const,
  adminCategories: (page: number, limit: number) =>
    ['catalog', 'admin-categories', { page, limit }] as const,
  publicCategories: (page: number, limit: number) =>
    ['catalog', 'public-categories', { page, limit }] as const,
  publicWorkshops: (page: number, limit: number) =>
    ['catalog', 'public-workshops', { page, limit }] as const,
  publicProducts: (filters: PublicProductFilters) =>
    ['catalog', 'public-products', filters] as const,
  publicProduct: (id: string) => ['catalog', 'public-product', id] as const,
  artisanProducts: (filters: ArtisanProductFilters) =>
    ['catalog', 'artisan-products', filters] as const,
  artisanProduct: (id: string) => ['catalog', 'artisan-product', id] as const,
  artisanBatches: () => ['catalog', 'artisan-batches'] as const,
};
