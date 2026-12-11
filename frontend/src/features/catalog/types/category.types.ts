export interface AdminCategory {
  readonly id: string;
  readonly name: string;
  readonly is_active: boolean;
}

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total_records: number;
  readonly total_pages: number;
}

export interface AdminCategoriesResponse {
  readonly data: readonly AdminCategory[];
  readonly pagination: PaginationMeta;
}

export interface AdminCategoryResponse {
  readonly data: AdminCategory;
}

export interface CreateCategoryInput {
  readonly name: string;
}

export interface UpdateCategoryInput {
  readonly name: string;
  readonly is_active: boolean;
}
