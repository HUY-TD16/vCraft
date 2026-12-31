import type { PaginationMeta } from './category.types';

export type ProductStatus = 'draft' | 'published' | 'hidden';

export interface CatalogRef {
  readonly id: string;
  readonly name: string;
}

export interface CatalogImage {
  readonly id: string;
  readonly thumbnail_url: string;
  readonly display_url: string;
}

export interface PublicCategory {
  readonly id: string;
  readonly name: string;
  readonly is_active: boolean;
}

export interface PublicWorkshopOption {
  readonly id: string;
  readonly name: string;
}

export interface PublicProductListItem {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly category: CatalogRef;
  readonly workshop: CatalogRef;
  readonly thumbnail_url: string;
}

export interface PublicProductDetail {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly category: CatalogRef;
  readonly workshop: CatalogRef;
  readonly images: readonly CatalogImage[];
  readonly batch: {
    readonly id: string;
    readonly name: string;
    readonly trace_url: string;
  };
}

export interface OwnProduct {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly category: CatalogRef;
  readonly workshop: CatalogRef;
  readonly images: readonly CatalogImage[];
  readonly batch: {
    readonly id: string;
    readonly name: string;
    readonly trace_url: string | null;
  };
  readonly status: ProductStatus;
  readonly published_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ArtisanBatchOption {
  readonly id: string;
  readonly name: string;
  readonly status: 'draft' | 'published';
  readonly qr_token: string;
  readonly trace_url: string | null;
}

export interface PublicProductFilters {
  readonly categoryId?: string;
  readonly workshopId?: string;
  readonly page: number;
  readonly limit: number;
}

export interface ArtisanProductFilters {
  readonly status?: ProductStatus;
  readonly categoryId?: string;
  readonly batchId?: string;
  readonly search?: string;
  readonly page: number;
  readonly limit: number;
}

export interface CreateProductInput {
  readonly batch_id: string;
  readonly category_id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly image_ids: readonly string[];
}

export type UpdateProductInput = CreateProductInput;

export interface PaginatedResponse<T> {
  readonly data: readonly T[];
  readonly pagination: PaginationMeta;
}

export interface SingleResponse<T> {
  readonly data: T;
}
