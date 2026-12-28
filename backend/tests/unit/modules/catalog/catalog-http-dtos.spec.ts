import { describe, expect, it } from 'vitest';
import {
  AdminCategoryQueryDto,
  ArtisanProductQueryDto,
  CatalogIdParamsDto,
  CategoryCreateDto,
  CategoryUpdateDto,
  ProductCreateDto,
  ProductStatusDto,
  ProductUpdateDto,
  PublicCategoryQueryDto,
  PublicProductQueryDto,
} from '../../../../src/modules/catalog/adapters/http/dtos/catalog.dto';
import { toCategoryCreateInput, toCategoryUpdateInput, toProductWriteCommand } from '../../../../src/modules/catalog/adapters/http/mappers/catalog-http.mapper';

describe('Catalog HTTP DTO schemas', () => {
  it('accepts category writes and rejects unknown or invalid values', () => {
    expect(CategoryCreateDto.schema.safeParse({ name: '  Bình gốm  ' }).success).toBe(true);
    expect(CategoryCreateDto.schema.safeParse({ name: '   ' }).success).toBe(false);
    expect(CategoryCreateDto.schema.safeParse({ name: 'Bình', is_active: true }).success).toBe(false);
    expect(CategoryUpdateDto.schema.safeParse({ name: 'Bình', is_active: false }).success).toBe(true);
    expect(CategoryUpdateDto.schema.safeParse({ name: 'Bình', is_active: 'false' }).success).toBe(false);
  });

  it('converts admin and public category query filters with pagination and rejects extra query fields', () => {
    expect(PublicCategoryQueryDto.schema.parse({ page: '2', limit: '15' })).toEqual({ page: 2, limit: 15 });
    expect(AdminCategoryQueryDto.schema.parse({ is_active: 'false', search: 'Bát', page: '2', limit: '10' })).toEqual({
      is_active: false, search: 'Bát', page: 2, limit: 10,
    });
    expect(AdminCategoryQueryDto.schema.parse({ is_active: 'false', search: 'Bát' })).toEqual({
      is_active: false, search: 'Bát', page: 1, limit: 20,
    });
    expect(AdminCategoryQueryDto.schema.safeParse({ is_active: '0' }).success).toBe(false);
    expect(AdminCategoryQueryDto.schema.safeParse({ extra: '1' }).success).toBe(false);
  });

  it('validates positive bigint IDs at path and query boundaries', () => {
    const maxId = '9223372036854775807';
    expect(CatalogIdParamsDto.schema.safeParse({ id: maxId }).success).toBe(true);
    expect(CatalogIdParamsDto.schema.safeParse({ id: '0' }).success).toBe(false);
    expect(CatalogIdParamsDto.schema.safeParse({ id: 'abc' }).success).toBe(false);
    expect(CatalogIdParamsDto.schema.safeParse({ id: '9223372036854775808' }).success).toBe(false);
    expect(PublicProductQueryDto.schema.parse({ category_id: '3', page: '2', limit: '10' })).toEqual({
      category_id: '3', page: 2, limit: 10,
    });
    expect(PublicProductQueryDto.schema.safeParse({ workshop_id: '-4' }).success).toBe(false);
    expect(PublicProductQueryDto.schema.safeParse({ page: '0' }).success).toBe(false);
  });

  it('accepts product creation defaults and enforces write DTO strictness', () => {
    const body = { batch_id: '4', category_id: '2', name: 'Bình', price: 12_000, description: null };
    expect(ProductCreateDto.schema.parse(body)).toEqual({ ...body, image_ids: [] });
    expect(ProductCreateDto.schema.safeParse({ ...body, ignored: true }).success).toBe(false);
    expect(ProductCreateDto.schema.safeParse({ ...body, image_ids: Array.from({ length: 11 }, (_, i) => String(i + 1)) }).success).toBe(false);
    expect(ProductCreateDto.schema.safeParse({ ...body, price: 1.5 }).success).toBe(false);
    expect(ProductCreateDto.schema.safeParse({ ...body, description: undefined }).success).toBe(false);
  });

  it('requires image_ids on update and restricts product status transitions', () => {
    const body = { batch_id: '4', category_id: '2', name: 'Bình', price: 12_000, description: null, image_ids: ['9'] };
    expect(ProductUpdateDto.schema.safeParse(body).success).toBe(true);
    expect(ProductUpdateDto.schema.safeParse({ ...body, image_ids: undefined }).success).toBe(false);
    expect(ProductStatusDto.schema.safeParse({ status: 'published' }).success).toBe(true);
    expect(ProductStatusDto.schema.safeParse({ status: 'draft' }).success).toBe(false);
    expect(ArtisanProductQueryDto.schema.parse({ status: 'hidden', category_id: '2', page: '3', limit: '15' })).toEqual({
      status: 'hidden', category_id: '2', page: 3, limit: 15,
    });
    expect(ArtisanProductQueryDto.schema.safeParse({ search: 'a'.repeat(101) }).success).toBe(false);
    expect(ArtisanProductQueryDto.schema.safeParse({ status: 'removed' }).success).toBe(false);
  });

  it('maps validated HTTP fields to application command names', () => {
    const createCategory = CategoryCreateDto.schema.parse({ name: 'Bát đĩa' });
    expect(toCategoryCreateInput(createCategory)).toEqual({ name: 'Bát đĩa' });
    const updateCategory = CategoryUpdateDto.schema.parse({ name: 'Bình', is_active: false });
    expect(toCategoryUpdateInput(updateCategory)).toEqual({ name: 'Bình', isActive: false });
    const product = ProductCreateDto.schema.parse({
      batch_id: '4', category_id: '2', name: 'Bình', price: 12_000, description: null, image_ids: ['8'],
    });
    expect(toProductWriteCommand(product)).toEqual({
      batchId: '4', categoryId: '2', name: 'Bình', price: 12_000, description: null, imageIds: ['8'],
    });
  });
});
