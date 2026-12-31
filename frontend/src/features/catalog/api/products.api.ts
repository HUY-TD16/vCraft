import { apiClient } from '@/lib/api-client';
import type {
  ArtisanBatchOption,
  ArtisanProductFilters,
  CreateProductInput,
  OwnProduct,
  PaginatedResponse,
  PublicCategory,
  PublicProductDetail,
  PublicProductFilters,
  PublicProductListItem,
  PublicWorkshopOption,
  SingleResponse,
  UpdateProductInput,
} from '../types/product.types';

export function buildPublicProductsQuery(filters: PublicProductFilters): string {
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', String(filters.limit));
  if (filters.categoryId) params.set('category_id', filters.categoryId);
  if (filters.workshopId) params.set('workshop_id', filters.workshopId);
  return params.toString();
}

export function buildArtisanProductsQuery(filters: ArtisanProductFilters): string {
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', String(filters.limit));
  if (filters.status) params.set('status', filters.status);
  if (filters.categoryId) params.set('category_id', filters.categoryId);
  if (filters.batchId) params.set('batch_id', filters.batchId);
  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) params.set('search', trimmedSearch.slice(0, 100));
  return params.toString();
}

export function listPublicCategories(
  page = 1,
  limit = 100,
): Promise<PaginatedResponse<PublicCategory>> {
  return apiClient.get<PaginatedResponse<PublicCategory>>(
    `/categories?page=${page}&limit=${limit}`,
  );
}

export function listPublicWorkshops(
  page = 1,
  limit = 100,
): Promise<PaginatedResponse<PublicWorkshopOption>> {
  return apiClient.get<PaginatedResponse<PublicWorkshopOption>>(
    `/workshops?page=${page}&limit=${limit}`,
  );
}

export function listPublicProducts(
  filters: PublicProductFilters,
): Promise<PaginatedResponse<PublicProductListItem>> {
  return apiClient.get<PaginatedResponse<PublicProductListItem>>(
    `/products?${buildPublicProductsQuery(filters)}`,
  );
}

export function getPublicProduct(id: string): Promise<SingleResponse<PublicProductDetail>> {
  return apiClient.get<SingleResponse<PublicProductDetail>>(`/products/${encodeURIComponent(id)}`);
}

export function listArtisanProducts(
  filters: ArtisanProductFilters,
): Promise<PaginatedResponse<OwnProduct>> {
  return apiClient.get<PaginatedResponse<OwnProduct>>(
    `/artisan/products?${buildArtisanProductsQuery(filters)}`,
  );
}

export function getArtisanProduct(id: string): Promise<SingleResponse<OwnProduct>> {
  return apiClient.get<SingleResponse<OwnProduct>>(`/artisan/products/${encodeURIComponent(id)}`);
}

export function createArtisanProduct(
  input: CreateProductInput,
): Promise<SingleResponse<OwnProduct>> {
  return apiClient.post<SingleResponse<OwnProduct>>('/artisan/products', input);
}

export function updateArtisanProduct(
  id: string,
  input: UpdateProductInput,
): Promise<SingleResponse<OwnProduct>> {
  return apiClient.put<SingleResponse<OwnProduct>>(
    `/artisan/products/${encodeURIComponent(id)}`,
    input,
  );
}

export function changeArtisanProductStatus(
  id: string,
  status: 'published' | 'hidden',
): Promise<SingleResponse<OwnProduct>> {
  return apiClient.patch<SingleResponse<OwnProduct>>(
    `/artisan/products/${encodeURIComponent(id)}/status`,
    { status },
  );
}

export function deleteArtisanProduct(id: string): Promise<void> {
  return apiClient.delete(`/artisan/products/${encodeURIComponent(id)}`);
}

export function listArtisanBatchesForCatalog(): Promise<PaginatedResponse<ArtisanBatchOption>> {
  return apiClient.get<PaginatedResponse<ArtisanBatchOption>>('/artisan/batches?page=1&limit=100');
}
