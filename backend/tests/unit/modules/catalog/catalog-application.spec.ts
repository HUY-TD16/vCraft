import { describe, expect, it, vi } from 'vitest';
import type { TransactionContext, TransactionRunner } from '../../../../src/common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../src/common/application/types/contract-types';
import { BusinessRuleException } from '../../../../src/common/domain/errors/business-rule.exception';
import { Category } from '../../../../src/modules/catalog/domain/entities/category.entity';
import { Product } from '../../../../src/modules/catalog/domain/entities/product.entity';
import type { CatalogProductRecord } from '../../../../src/modules/catalog/application/dtos/catalog-use-case.dtos';
import type { ICategoryRepository, IProductRepository } from '../../../../src/modules/catalog/application/ports/repositories/catalog-repositories.port';
import type { ICatalogQueryPort } from '../../../../src/modules/catalog/application/ports/queries/catalog-query.port';
import type { IMediaContractResolver, ITraceabilityContractResolver } from '../../../../src/modules/catalog/application/ports/contract-resolvers.port';
import { CreateCategoryUseCase } from '../../../../src/modules/catalog/application/use-cases/create-category.use-case';
import { DeleteCategoryUseCase } from '../../../../src/modules/catalog/application/use-cases/delete-category.use-case';
import { CreateProductUseCase } from '../../../../src/modules/catalog/application/use-cases/create-product.use-case';
import { DeleteProductUseCase } from '../../../../src/modules/catalog/application/use-cases/delete-product.use-case';
import { UpdateCategoryUseCase } from '../../../../src/modules/catalog/application/use-cases/update-category.use-case';
import { ListAdminCategoriesUseCase } from '../../../../src/modules/catalog/application/use-cases/list-admin-categories.use-case';
import { ListPublicCategoriesUseCase } from '../../../../src/modules/catalog/application/use-cases/list-public-categories.use-case';
import { ListPublicProductsUseCase } from '../../../../src/modules/catalog/application/use-cases/list-public-products.use-case';
import { GetPublicProductUseCase } from '../../../../src/modules/catalog/application/use-cases/get-public-product.use-case';
import { ListArtisanProductsUseCase } from '../../../../src/modules/catalog/application/use-cases/list-artisan-products.use-case';
import { GetArtisanProductUseCase } from '../../../../src/modules/catalog/application/use-cases/get-artisan-product.use-case';
import { UpdateProductUseCase } from '../../../../src/modules/catalog/application/use-cases/update-product.use-case';
import { ChangeProductStatusUseCase } from '../../../../src/modules/catalog/application/use-cases/change-product-status.use-case';

const NOW = new Date('2026-12-03T08:00:00.000Z');
const tx = Object.freeze({}) as TransactionContext;
const admin: AuthenticatedActor = { accountId: '1', role: 'admin', workshopId: null, authVersion: 1, sessionId: 'admin-session', sessionLevel: 'normal' };
const artisan: AuthenticatedActor = { accountId: '2', role: 'artisan', workshopId: '30', authVersion: 1, sessionId: 'artisan-session', sessionLevel: 'normal' };
const anotherArtisan: AuthenticatedActor = { ...artisan, workshopId: '31' };

function category(id = '7', isActive = true) {
  return Category.reconstitute({ id, name: 'Đồ gốm', is_active: isActive, created_at: NOW, updated_at: NOW });
}

function product(overrides: Partial<Parameters<typeof Product.reconstitute>[0]> = {}) {
  return Product.create({
    id: '11', workshop_id: '30', batch_id: '901', category_id: '7', name: 'Bình gốm',
    price: 1250000, description: null, image_ids: ['12'], created_at: NOW, updated_at: NOW, ...overrides,
  });
}

function record(item: Product = product()): CatalogProductRecord {
  return {
    product: item,
    category: { id: item.category_id, name: 'Đồ gốm' },
    workshop: { id: item.workshop_id, name: 'Xưởng Bát Tràng' },
    batch: { id: item.batch_id, name: 'Lô 1', status: 'published', qr_token: 'qr-token' },
  };
}

function memoryRunner<T extends object>(state: T): TransactionRunner {
  return {
    async run<R>(work: (context: TransactionContext) => Promise<R>): Promise<R> {
      const before = structuredClone(state);
      try { return await work(tx); }
      catch (error) {
        for (const key of Object.keys(state)) Reflect.set(state, key, Reflect.get(before, key));
        throw error;
      }
    },
  };
}

function mediaResolver(replaceImages: ReturnType<typeof vi.fn> = vi.fn().mockResolvedValue(undefined)): IMediaContractResolver {
  return {
    get: () => ({
      replaceImages,
      retainHistoryImages: vi.fn(),
      attachInitialWorkshopScope: vi.fn(),
      getImageDto: vi.fn().mockImplementation(async ({ imageId }) => ({
        id: imageId, thumbnail_url: `/media/${imageId}/thumbnail`, display_url: `/media/${imageId}/display`,
      })),
    }),
  } as unknown as IMediaContractResolver;
}

describe('Catalog application use cases', () => {
  it('rejects non-admin category creation before opening a transaction', async () => {
    const run = vi.fn(async () => undefined);
    const useCase = new CreateCategoryUseCase({ run } as unknown as TransactionRunner, {} as ICategoryRepository);

    await expect(useCase.execute({ actor: artisan, name: 'Đồ thờ', now: NOW })).rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
    expect(run).not.toHaveBeenCalled();
  });

  it('creates a normalized category inside the transaction and returns only its DTO fields', async () => {
    const categories = {
      create: vi.fn(async (value: Category) => Category.reconstitute({ ...value, id: '8' })),
    } as unknown as ICategoryRepository;
    const useCase = new CreateCategoryUseCase(memoryRunner({}), categories);

    await expect(useCase.execute({ actor: admin, name: '  Đồ thờ  ', now: NOW })).resolves.toEqual({
      id: '8', name: 'Đồ thờ', is_active: true,
    });
    expect(categories.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Đồ thờ' }), tx);
  });

  it('locks a category and blocks its deletion while products or quote requests still reference it', async () => {
    const categories = {
      lockById: vi.fn().mockResolvedValue(category()),
      isReferenced: vi.fn().mockResolvedValue(true),
      delete: vi.fn(),
    } as unknown as ICategoryRepository;
    const useCase = new DeleteCategoryUseCase(memoryRunner({}), categories);

    await expect(useCase.execute({ actor: admin, categoryId: '7' })).rejects.toMatchObject({ code: 'RESOURCE_IN_USE' });
    expect(categories.lockById).toHaveBeenCalledWith('7', tx);
    expect(categories.delete).not.toHaveBeenCalled();
  });

  it('updates a category only after locking it and rejects an unknown category', async () => {
    const categories = {
      lockById: vi.fn().mockResolvedValue(category()),
      update: vi.fn(async (value: Category) => value),
    } as unknown as ICategoryRepository;
    const useCase = new UpdateCategoryUseCase(memoryRunner({}), categories);
    await expect(useCase.execute({ actor: admin, categoryId: '7', name: 'Bát đĩa', isActive: false, now: NOW }))
      .resolves.toEqual({ id: '7', name: 'Bát đĩa', is_active: false });
    expect(categories.lockById).toHaveBeenCalledWith('7', tx);

    (categories.lockById as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    await expect(useCase.execute({ actor: admin, categoryId: '99', name: 'Missing', isActive: true, now: NOW }))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('lists public active categories and requires Admin for the admin category query', async () => {
    const categoryPage = { data: [category()], pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 } };
    const queries = { findCategories: vi.fn().mockResolvedValue(categoryPage) } as unknown as ICatalogQueryPort;
    const publicUseCase = new ListPublicCategoriesUseCase(memoryRunner({}), queries);
    await expect(publicUseCase.execute()).resolves.toEqual({
      data: [{ id: '7', name: 'Đồ gốm', is_active: true }],
      pagination: categoryPage.pagination,
    });
    expect(queries.findCategories).toHaveBeenCalledWith({ isActive: true, page: 1, limit: 20 }, tx);

    const adminUseCase = new ListAdminCategoriesUseCase(memoryRunner({}), queries);
    await expect(adminUseCase.execute({ actor: artisan })).rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
    await expect(adminUseCase.execute({ actor: admin, isActive: false, search: 'Đồ', page: 2, limit: 10 }))
      .resolves.toEqual({
        data: [{ id: '7', name: 'Đồ gốm', is_active: true }],
        pagination: categoryPage.pagination,
      });
    expect(queries.findCategories).toHaveBeenLastCalledWith({ isActive: false, search: 'Đồ', page: 2, limit: 10 }, tx);
  });

  it('creates a product only after category and batch checks and updates Media in the same transaction', async () => {
    const saved = product({ id: '55' });
    const categories = { lockById: vi.fn().mockResolvedValue(category()) } as unknown as ICategoryRepository;
    const products = { create: vi.fn().mockResolvedValue(saved) } as unknown as IProductRepository;
    const queries = { findOwnProduct: vi.fn().mockResolvedValue(record(saved)) } as unknown as ICatalogQueryPort;
    const assertBatch = vi.fn().mockResolvedValue({ id: '901', workshop_id: '30', status: 'draft' });
    const traceability = { get: () => ({ assertBatch }) } as unknown as ITraceabilityContractResolver;
    const replaceImages = vi.fn().mockResolvedValue(undefined);
    const useCase = new CreateProductUseCase(memoryRunner({}), categories, products, queries, traceability, mediaResolver(replaceImages));

    const result = await useCase.execute({
      actor: artisan,
      write: { batchId: '901', categoryId: '7', name: 'Bình gốm', price: 1250000, description: null, imageIds: ['12'] },
      now: NOW,
    });

    expect(assertBatch).toHaveBeenCalledWith({ batchId: '901', workshopId: '30', requirePublished: false }, tx);
    expect(replaceImages).toHaveBeenCalledWith(expect.objectContaining({ contextId: '55', workshopId: '30', imageIds: ['12'] }), tx);
    expect(result.id).toBe('55');
    expect(result.images[0]?.id).toBe('12');
  });

  it('does not allow selecting an inactive category for a new product', async () => {
    const categories = { lockById: vi.fn().mockResolvedValue(category('7', false)) } as unknown as ICategoryRepository;
    const products = { create: vi.fn() } as unknown as IProductRepository;
    const traceability = { get: () => ({ assertBatch: vi.fn() }) } as unknown as ITraceabilityContractResolver;
    const useCase = new CreateProductUseCase(memoryRunner({}), categories, products, {} as ICatalogQueryPort, traceability, mediaResolver());

    await expect(useCase.execute({
      actor: artisan,
      write: { batchId: '901', categoryId: '7', name: 'Bình', price: 1000, description: null, imageIds: [] },
      now: NOW,
    })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(products.create).not.toHaveBeenCalled();
  });

  it('updates an owned product and replaces its images through Media in the same transaction', async () => {
    const current = product();
    const products = {
      lockById: vi.fn().mockResolvedValue(current),
      update: vi.fn(async (value: Product) => value),
    } as unknown as IProductRepository;
    const queries = { findOwnProduct: vi.fn(async (_id: string, _workshopId: string) => record(current.update({
      write: { batch_id: current.batch_id, category_id: current.category_id, name: 'Bình mới', price: 20_000, description: null, image_ids: ['14'] },
      currentBatchStatus: 'draft', selectedBatchStatus: 'draft', now: NOW,
    }))) } as unknown as ICatalogQueryPort;
    const traceability = { get: () => ({ assertBatch: vi.fn().mockResolvedValue({ status: 'draft' }) }) } as unknown as ITraceabilityContractResolver;
    const replaceImages = vi.fn().mockResolvedValue(undefined);
    const useCase = new UpdateProductUseCase(memoryRunner({}), {} as ICategoryRepository, products, queries, traceability, mediaResolver(replaceImages));

    const result = await useCase.execute({ actor: artisan, productId: current.id, write: {
      batchId: current.batch_id, categoryId: current.category_id, name: 'Bình mới', price: 20_000, description: null, imageIds: ['14'],
    }, now: NOW });
    expect(result.name).toBe('Bình mới');
    expect(replaceImages).toHaveBeenCalledWith(expect.objectContaining({ contextId: current.id, imageIds: ['14'] }), tx);
    expect(products.update).toHaveBeenCalledWith(expect.objectContaining({ name: 'Bình mới' }), tx);
  });

  it('locks distinct batches in ascending numeric ID order when changing a draft product batch', async () => {
    const current = product({ batch_id: '20' });
    const products = {
      lockById: vi.fn().mockResolvedValue(current),
      update: vi.fn(async (value: Product) => value),
    } as unknown as IProductRepository;
    const queries = { findOwnProduct: vi.fn(async () => record(product({ batch_id: '5' }))) } as unknown as ICatalogQueryPort;
    const lockOrder: string[] = [];
    const assertBatch = vi.fn(async (input: { batchId: string }) => {
      lockOrder.push(input.batchId);
      return { id: input.batchId, workshopId: '30', status: 'draft' as const };
    });
    const traceability = { get: () => ({ assertBatch }) } as unknown as ITraceabilityContractResolver;
    const useCase = new UpdateProductUseCase(memoryRunner({}), {} as ICategoryRepository, products, queries, traceability, mediaResolver());

    await useCase.execute({
      actor: artisan,
      productId: current.id,
      write: {
        batchId: '5', categoryId: current.category_id, name: current.name,
        price: current.price, description: null, imageIds: ['12'],
      },
      now: NOW,
    });
    expect(lockOrder).toEqual(['5', '20']);
  });

  it('publishes only after validating the batch and current image set', async () => {
    const draft = product();
    const products = { lockById: vi.fn().mockResolvedValue(draft), update: vi.fn(async (value: Product) => value) } as unknown as IProductRepository;
    const queries = { findOwnProduct: vi.fn(async () => record(draft.publish({ batchStatus: 'published', now: NOW }))) } as unknown as ICatalogQueryPort;
    const assertBatch = vi.fn().mockResolvedValue({ status: 'published' });
    const traceability = { get: () => ({ assertBatch }) } as unknown as ITraceabilityContractResolver;
    const useCase = new ChangeProductStatusUseCase(memoryRunner({}), products, queries, traceability, mediaResolver());

    const result = await useCase.execute({ actor: artisan, productId: draft.id, status: 'published', now: NOW });
    expect(result.status).toBe('published');
    expect(assertBatch).toHaveBeenCalledWith({ batchId: draft.batch_id, workshopId: '30', requirePublished: false }, tx);

    const noImages = product({ image_ids: [] });
    (products.lockById as ReturnType<typeof vi.fn>).mockResolvedValueOnce(noImages);
    await expect(useCase.execute({ actor: artisan, productId: noImages.id, status: 'published', now: NOW }))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('maps public list/detail and own list/detail responses through Media image DTOs', async () => {
    const published = product().publish({ batchStatus: 'published', now: NOW });
    const publishedRecord = record(published);
    const publicPage = {
      data: [publishedRecord],
      pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    };
    const ownPage = {
      data: [record()],
      pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    };
    const queries = {
      listPublicProducts: vi.fn().mockResolvedValue(publicPage),
      findPublicProduct: vi.fn().mockResolvedValue(publishedRecord),
      listOwnProducts: vi.fn().mockResolvedValue(ownPage),
      findOwnProduct: vi.fn().mockResolvedValue(record()),
    } as unknown as ICatalogQueryPort;
    const media = mediaResolver();

    const listPublic = new ListPublicProductsUseCase(memoryRunner({}), queries, media);
    const publicResult = await listPublic.execute({ page: 1, limit: 20 });
    expect(publicResult.data[0]).toMatchObject({ id: published.id, thumbnail_url: '/media/12/thumbnail' });
    expect(publicResult.pagination.total_records).toBe(1);

    const getPublic = new GetPublicProductUseCase(memoryRunner({}), queries, media);
    await expect(getPublic.execute({ productId: published.id })).resolves.toMatchObject({
      id: published.id, images: [{ id: '12' }], batch: { trace_url: '/api/v1/trace/qr-token' },
    });
    const listOwn = new ListArtisanProductsUseCase(memoryRunner({}), queries, media);
    const ownResult = await listOwn.execute({ actor: artisan });
    expect(ownResult.data).toMatchObject([{ id: '11', status: 'draft', images: [{ id: '12' }] }]);
    expect(ownResult.pagination).toEqual(ownPage.pagination);
    const getOwn = new GetArtisanProductUseCase(memoryRunner({}), queries, media);
    await expect(getOwn.execute({ actor: artisan, productId: '11' })).resolves.toMatchObject({ id: '11', status: 'draft' });
    expect(queries.listOwnProducts).toHaveBeenCalledWith({
      workshopId: '30', status: undefined, categoryId: undefined, batchId: undefined, search: undefined, page: 1, limit: 20,
    }, tx);
  });

  it('hides another artisan’s product as not found and leaves Media unchanged', async () => {
    const products = { lockById: vi.fn().mockResolvedValue(product()) } as unknown as IProductRepository;
    const replaceImages = vi.fn();
    const useCase = new DeleteProductUseCase(memoryRunner({}), products, mediaResolver(replaceImages));

    await expect(useCase.execute({ actor: anotherArtisan, productId: '11' })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(replaceImages).not.toHaveBeenCalled();
  });

  it('deletes an owned draft and delegates image detachment to Media in the same transaction', async () => {
    const draft = product();
    const events: string[] = [];
    const products = {
      lockById: vi.fn().mockResolvedValue(draft),
      isReferenced: vi.fn().mockResolvedValue(false),
      delete: vi.fn(async () => { events.push('delete product'); }),
    } as unknown as IProductRepository;
    const replaceImages = vi.fn(async (
      _input: Parameters<import('../../../../src/modules/media/public/contracts/media.contract').IMediaContract['replaceImages']>[0],
      context: TransactionContext,
    ) => { events.push('detach images'); expect(context).toBe(tx); });
    const useCase = new DeleteProductUseCase(memoryRunner({}), products, mediaResolver(replaceImages));

    await expect(useCase.execute({ actor: artisan, productId: draft.id })).resolves.toBeUndefined();
    expect(events).toEqual(['detach images', 'delete product']);
    expect(products.isReferenced).toHaveBeenCalledWith(draft.id, tx);
  });

  it('rolls back product creation when Media rejects the image replacement', async () => {
    const state = { products: [] as Product[] };
    const products = {
      create: vi.fn(async (item: Product) => {
        const created = Product.reconstitute({ ...item, id: '55' });
        state.products.push(created);
        return created;
      }),
    } as unknown as IProductRepository;
    const categories = { lockById: vi.fn().mockResolvedValue(category()) } as unknown as ICategoryRepository;
    const queries = { findOwnProduct: vi.fn() } as unknown as ICatalogQueryPort;
    const traceability = { get: () => ({ assertBatch: vi.fn().mockResolvedValue({ status: 'draft' }) }) } as unknown as ITraceabilityContractResolver;
    const media = mediaResolver(vi.fn().mockRejectedValue(new BusinessRuleException('IMAGE_CONTEXT_MISMATCH')));
    const useCase = new CreateProductUseCase(memoryRunner(state), categories, products, queries, traceability, media);

    await expect(useCase.execute({
      actor: artisan,
      write: { batchId: '901', categoryId: '7', name: 'Bình', price: 1000, description: null, imageIds: ['12'] },
      now: NOW,
    })).rejects.toMatchObject({ code: 'IMAGE_CONTEXT_MISMATCH' });
    expect(state.products).toEqual([]);
  });
});
