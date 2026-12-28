import type { Id } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { Product } from '../../domain/entities/product.entity';
import type { ProductStatus } from '../../domain/value-objects/product-status';
import type { ImageDto } from '../../../media/public/dtos/media.dto';

export interface CategoryDto {
  readonly id: Id;
  readonly name: string;
  readonly is_active: boolean;
}

export interface ProductCategoryRef {
  readonly id: Id;
  readonly name: string;
}

export interface ProductWorkshopRef {
  readonly id: Id;
  readonly name: string;
}

export interface ProductBatchRef {
  readonly id: Id;
  readonly name: string;
  readonly status: 'draft' | 'published';
  readonly qr_token: string;
}

export interface CatalogProductRecord {
  readonly product: Product;
  readonly category: ProductCategoryRef;
  readonly workshop: ProductWorkshopRef;
  readonly batch: ProductBatchRef;
}

export interface PublicProductListItemDto {
  readonly id: Id;
  readonly name: string;
  readonly price: number;
  readonly category: ProductCategoryRef;
  readonly workshop: ProductWorkshopRef;
  readonly thumbnail_url: string;
}

export interface PublicProductDto {
  readonly id: Id;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly category: ProductCategoryRef;
  readonly workshop: ProductWorkshopRef;
  readonly images: readonly ImageDto[];
  readonly batch: { readonly id: Id; readonly name: string; readonly trace_url: string };
}

export interface OwnProductDto extends Omit<PublicProductDto, 'batch'> {
  readonly status: ProductStatus;
  readonly published_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly batch: { readonly id: Id; readonly name: string; readonly trace_url: string | null };
}

export interface CategoryQuery {
  readonly isActive?: boolean;
  readonly search?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface PublicProductQuery {
  readonly categoryId?: Id;
  readonly workshopId?: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface OwnProductQuery {
  readonly status?: ProductStatus;
  readonly categoryId?: Id;
  readonly batchId?: Id;
  readonly search?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface ProductWriteCommand {
  readonly batchId: Id;
  readonly categoryId: Id;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly imageIds: readonly Id[];
}

export type PublicProductListResult = PageResult<PublicProductListItemDto>;

