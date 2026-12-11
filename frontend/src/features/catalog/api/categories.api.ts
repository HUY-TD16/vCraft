import { apiClient } from '@/lib/api-client';
import type {
  AdminCategoriesResponse,
  AdminCategoryResponse,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types/category.types';

export function listAdminCategories(page: number, limit: number): Promise<AdminCategoriesResponse> {
  return apiClient.get<AdminCategoriesResponse>(`/admin/categories?page=${page}&limit=${limit}`);
}

export function createAdminCategory(input: CreateCategoryInput): Promise<AdminCategoryResponse> {
  return apiClient.post<AdminCategoryResponse>('/admin/categories', input);
}

export function updateAdminCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<AdminCategoryResponse> {
  return apiClient.put<AdminCategoryResponse>(`/admin/categories/${id}`, input);
}

export function deleteAdminCategory(id: string): Promise<void> {
  return apiClient.delete(`/admin/categories/${id}`);
}
