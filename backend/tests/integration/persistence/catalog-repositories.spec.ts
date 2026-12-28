import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TransactionContext, TransactionRunner } from '../../../src/common/application/ports/transaction-runner';
import type { TrustedActor } from '../../../src/common/application/types/contract-types';
import type { PrismaService } from '../../../src/infrastructure/database/prisma/prisma.service';
import type { PrismaTransactionRunner } from '../../../src/infrastructure/database/transactions/prisma-transaction-runner';
import { Category } from '../../../src/modules/catalog/domain/entities/category.entity';
import { Product } from '../../../src/modules/catalog/domain/entities/product.entity';

const testUrl = process.env.VCRAFT_TEST_DATABASE_URL;
const NOW = new Date('2026-12-03T08:00:00.000Z');

describe.skipIf(!testUrl)('Catalog persistence and contract adapters on PostgreSQL', () => {
  let db: PrismaService;
  let pg: PrismaTransactionRunner;
  let runner: TransactionRunner;
  let categories: import('../../../src/modules/catalog/adapters/persistence/repositories/prisma-category.repository').PrismaCategoryRepository;
  let products: import('../../../src/modules/catalog/adapters/persistence/repositories/prisma-product.repository').PrismaProductRepository;
  let queries: import('../../../src/modules/catalog/adapters/persistence/queries/prisma-catalog.query').PrismaCatalogQuery;
  let contract: import('../../../src/modules/catalog/application/services/catalog.service').CatalogService;

  const created = {
    accounts: [] as bigint[],
    workshops: [] as bigint[],
    quotas: [] as bigint[],
    categories: [] as bigint[],
    batches: [] as bigint[],
    products: [] as bigint[],
    quoteRequests: [] as bigint[],
    reservations: [] as bigint[],
    images: [] as bigint[],
  };

  class SchemaScopedRunner implements TransactionRunner {
    constructor(private readonly inner: PrismaTransactionRunner, private readonly schema: string) {}
    run<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T> {
      return this.inner.run(async tx => {
        await this.inner.getClient(tx).$queryRaw`SELECT set_config('search_path', quote_ident(${this.schema}::text), true)`;
        return work(tx);
      });
    }
  }

  async function newAccount(role: 'artisan' | 'buyer' | 'admin' = 'artisan') {
    const account = await db.account.create({ data: {
      username: randomUUID().replaceAll('-', '').slice(0, 30), password_hash: 'catalog-test', role,
      ...(role === 'buyer' ? { display_name: 'Buyer test', phone: '0900000000' } : {}),
    } });
    created.accounts.push(account.id);
    return account;
  }

  async function newWorkshop() {
    const account = await newAccount('artisan');
    const workshop = await db.workshop.create({ data: { account_id: account.id, name: `Catalog ${randomUUID().slice(0, 8)}` } });
    created.workshops.push(workshop.id);
    const quota = await db.storageQuota.create({ data: { workshop_id: workshop.id, limit_bytes: 1_000_000n } });
    created.quotas.push(quota.id);
    return { account, workshop, quota };
  }

  async function newCategory(name = `Category ${randomUUID()}`) {
    const category = await runner.run(tx => categories.create(Category.reconstitute({
      id: '1', name, is_active: true, created_at: NOW, updated_at: NOW,
    }), tx));
    created.categories.push(BigInt(category.id));
    return category;
  }

  async function newBatch(workshopId: bigint, status: 'draft' | 'published' = 'draft') {
    const batch = await db.batch.create({ data: {
      workshop_id: workshopId, name: `Batch ${randomUUID().slice(0, 8)}`,
      qr_token: randomUUID().replaceAll('-', ''), status, published_at: status === 'published' ? NOW : null,
    } });
    created.batches.push(batch.id);
    return batch;
  }

  async function newProduct(input: { workshopId: bigint; batchId: bigint; categoryId: bigint; status?: 'draft' | 'published' | 'hidden' }) {
    const status = input.status ?? 'draft';
    const product = Product.reconstitute({
      id: '9223372036854775807', workshop_id: input.workshopId.toString(), batch_id: input.batchId.toString(), category_id: input.categoryId.toString(),
      name: `Product ${randomUUID().slice(0, 8)}`, price: 12_500, description: null, status,
      published_at: status === 'draft' ? null : NOW, created_at: NOW, updated_at: NOW, image_ids: [],
    });
    const saved = await runner.run(tx => products.create(product, tx));
    created.products.push(BigInt(saved.id));
    return saved;
  }

  async function addAttachedProductImage(input: { accountId: bigint; quotaId: bigint; productId: bigint }) {
    const reservation = await db.uploadReservation.create({ data: {
      quota_id: input.quotaId, uploaded_by: input.accountId, context_type: 'product', context_id: input.productId,
      budget_bytes: 16_000_000n, actual_bytes: 128n, status: 'committed',
      storage_prefix: `catalog/${randomUUID()}`, expires_at: new Date(Date.now() + 60_000),
    } });
    created.reservations.push(reservation.id);
    const key = randomUUID();
    const image = await db.image.create({ data: {
      uploaded_by: input.accountId, context_type: 'product', context_id: input.productId,
      thumbnail_key: `${key}/thumbnail.webp`, display_key: `${key}/display.webp`,
      original_size_bytes: 0, thumbnail_size_bytes: 32n, display_size_bytes: 64n,
      quota_id: input.quotaId, reservation_id: reservation.id, width: 1, height: 1,
      storage_state: 'ready', is_attached: true,
    } });
    created.images.push(image.id);
    return image;
  }

  function actor(accountId: bigint, workshopId: bigint, role: 'artisan' | 'admin' = 'artisan'): TrustedActor {
    return { accountId: accountId.toString(), role, workshopId: role === 'artisan' ? workshopId.toString() : null, authVersion: 1, sessionId: 'catalog-test' };
  }

  beforeAll(async () => {
    const { PrismaService } = await import('../../../src/infrastructure/database/prisma/prisma.service');
    const { PrismaTransactionRunner } = await import('../../../src/infrastructure/database/transactions/prisma-transaction-runner');
    const categoryRepo = await import('../../../src/modules/catalog/adapters/persistence/repositories/prisma-category.repository');
    const productRepo = await import('../../../src/modules/catalog/adapters/persistence/repositories/prisma-product.repository');
    const catalogQuery = await import('../../../src/modules/catalog/adapters/persistence/queries/prisma-catalog.query');
    const catalogService = await import('../../../src/modules/catalog/application/services/catalog.service');
    const url = new URL(testUrl!);
    const schema = url.searchParams.get('schema');
    if (!schema) throw new Error('VCRAFT_TEST_DATABASE_URL must set a dedicated schema query parameter.');
    db = new PrismaService({ DATABASE_URL: url.toString() });
    pg = new PrismaTransactionRunner(db);
    runner = new SchemaScopedRunner(pg, schema);
    categories = new categoryRepo.PrismaCategoryRepository(pg);
    products = new productRepo.PrismaProductRepository(pg);
    queries = new catalogQuery.PrismaCatalogQuery(pg);
    contract = new catalogService.CatalogService(queries);
  });

  afterAll(async () => {
    if (!db) return;
    await db.product.deleteMany({ where: { id: { in: created.products } } });
    await db.quoteRequest.deleteMany({ where: { id: { in: created.quoteRequests } } });
    await db.image.deleteMany({ where: { id: { in: created.images } } });
    await db.uploadReservation.deleteMany({ where: { id: { in: created.reservations } } });
    await db.batch.deleteMany({ where: { id: { in: created.batches } } });
    await db.category.deleteMany({ where: { id: { in: created.categories } } });
    await db.storageQuota.deleteMany({ where: { id: { in: created.quotas } } });
    await db.workshop.deleteMany({ where: { id: { in: created.workshops } } });
    await db.account.deleteMany({ where: { id: { in: created.accounts } } });
    await db.$disconnect();
  });

  it('persists and locks categories, maps duplicate names, and detects product/request references', async () => {
    const category = await newCategory();
    const { workshop } = await newWorkshop();
    const batch = await newBatch(workshop.id);
    const product = await newProduct({ workshopId: workshop.id, batchId: batch.id, categoryId: BigInt(category.id) });
    const buyer = await newAccount('buyer');
    const request = await db.quoteRequest.create({ data: { buyer_id: buyer.id, category_id: BigInt(category.id), status: 'draft_request' } });
    created.quoteRequests.push(request.id);

    const updated = await runner.run(async tx => {
      const locked = await categories.lockById(category.id, tx);
      expect(locked?.name).toBe(category.name);
      return categories.update(locked!.rename('Renamed category', new Date('2026-12-04T08:00:00.000Z')).setActive(false, new Date('2026-12-04T08:00:00.000Z')), tx);
    });
    expect(updated).toMatchObject({ id: category.id, name: 'Renamed category', is_active: false });
    expect(await runner.run(tx => categories.lockById('9223372036854775807', tx))).toBeNull();
    expect(await runner.run(tx => categories.isReferenced(category.id, tx))).toBe(true);
    expect((await runner.run(tx => queries.findCategories({ isActive: false, search: 'Renamed', page: 1, limit: 10 }, tx))).data)
      .toEqual([expect.objectContaining({ id: category.id, name: 'Renamed category', is_active: false })]);
    await expect(runner.run(tx => categories.create(Category.reconstitute({
      id: '9223372036854775807', name: 'Renamed category', is_active: true, created_at: NOW, updated_at: NOW,
    }), tx))).rejects.toMatchObject({ code: 'NAME_TAKEN' });
    expect(product.id).toMatch(/^[1-9]\d*$/);
    expect(product.id).not.toBe('9223372036854775807');
    expect(await db.product.findUnique({ where: { id: BigInt(product.id) } })).not.toBeNull();
  });

  it('updates and deletes a locked draft product, scopes artisan filters, and deletes an unused category', async () => {
    const category = await newCategory();
    const { workshop } = await newWorkshop();
    const batch = await newBatch(workshop.id);
    const product = await newProduct({ workshopId: workshop.id, batchId: batch.id, categoryId: BigInt(category.id) });
    const saved = await runner.run(async tx => {
      const locked = await products.lockById(product.id, tx);
      expect(locked?.name).toBe(product.name);
      return products.update(locked!.update({
        write: {
          batch_id: locked!.batch_id, category_id: locked!.category_id, name: 'Updated draft',
          price: 22_000, description: 'Updated description', image_ids: [],
        },
        currentBatchStatus: 'draft', selectedBatchStatus: 'draft', now: new Date('2026-12-04T08:00:00.000Z'),
      }), tx);
    });
    expect(saved).toMatchObject({ id: product.id, name: 'Updated draft', price: 22_000, description: 'Updated description' });
    expect((await runner.run(tx => queries.listOwnProducts({
      workshopId: workshop.id.toString(), status: 'draft', categoryId: category.id, batchId: batch.id.toString(), search: 'Updated', page: 1, limit: 10,
    }, tx))).data).toMatchObject([{ product: { id: product.id, name: 'Updated draft' } }]);
    expect(await runner.run(tx => queries.canManageProductImageTarget({ productId: product.id, workshopId: workshop.id.toString() }, tx))).toBe(true);
    expect(await runner.run(tx => queries.canManageProductImageTarget({ productId: product.id, workshopId: '9223372036854775807' }, tx))).toBe(false);
    expect(await runner.run(tx => products.isReferenced(product.id, tx))).toBe(false);
    await runner.run(tx => products.delete(product.id, tx));
    expect(await runner.run(tx => products.lockById(product.id, tx))).toBeNull();

    const unused = await newCategory();
    await runner.run(tx => categories.delete(unused.id, tx));
    expect(await runner.run(tx => categories.lockById(unused.id, tx))).toBeNull();
  });

  it('queries only eligible public products, maps attached images, and enforces contract image access', async () => {
    const category = await newCategory();
    const first = await newWorkshop();
    const second = await newWorkshop();
    const publishedBatch = await newBatch(first.workshop.id, 'published');
    const draftBatch = await newBatch(second.workshop.id, 'draft');
    const publicProduct = await newProduct({ workshopId: first.workshop.id, batchId: publishedBatch.id, categoryId: BigInt(category.id), status: 'published' });
    const privateProduct = await newProduct({ workshopId: second.workshop.id, batchId: draftBatch.id, categoryId: BigInt(category.id) });
    const publicImage = await addAttachedProductImage({ accountId: first.account.id, quotaId: first.quota.id, productId: BigInt(publicProduct.id) });
    const privateImage = await addAttachedProductImage({ accountId: second.account.id, quotaId: second.quota.id, productId: BigInt(privateProduct.id) });

    const page = await runner.run(tx => queries.listPublicProducts({ categoryId: category.id, page: 1, limit: 10 }, tx));
    expect(page.data.map(row => row.product.id)).toEqual([publicProduct.id]);
    expect(page.data[0].product.image_ids).toEqual([publicImage.id.toString()]);
    expect(page.pagination).toMatchObject({ page: 1, limit: 10, total_records: 1, total_pages: 1 });
    expect(await runner.run(tx => queries.findPublicProduct(privateProduct.id, tx))).toBeNull();
    expect(await runner.run(tx => queries.findOwnProduct(privateProduct.id, second.workshop.id.toString(), tx))).toMatchObject({ product: { id: privateProduct.id } });

    expect(await runner.run(tx => contract.findEligibleWorkshopIds({ categoryId: category.id }, tx))).toEqual([first.workshop.id.toString()]);
    await expect(runner.run(tx => contract.findEligibleWorkshopIds({ categoryId: '9223372036854775807' }, tx)))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    await expect(runner.run(tx => contract.assertEligibleWorkshops({ categoryId: category.id, workshopIds: [first.workshop.id.toString()] }, tx))).resolves.toBeUndefined();
    await expect(runner.run(tx => contract.assertEligibleWorkshops({ categoryId: category.id, workshopIds: [second.workshop.id.toString()] }, tx)))
      .rejects.toMatchObject({ code: 'NO_ELIGIBLE_WORKSHOP' });

    await db.category.update({ where: { id: BigInt(category.id) }, data: { is_active: false } });
    await expect(runner.run(tx => contract.findEligibleWorkshopIds({ categoryId: category.id }, tx)))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(runner.run(tx => contract.assertEligibleWorkshops({ categoryId: category.id, workshopIds: [first.workshop.id.toString()] }, tx)))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    await db.category.update({ where: { id: BigInt(category.id) }, data: { is_active: true } });

    expect(await runner.run(tx => contract.getProductImageAccess({ productId: publicProduct.id, imageId: publicImage.id.toString(), actorOrNull: null }, tx)))
      .toEqual({ canRead: true });
    expect(await runner.run(tx => contract.getProductImageAccess({ productId: privateProduct.id, imageId: privateImage.id.toString(), actorOrNull: actor(second.account.id, second.workshop.id) }, tx)))
      .toEqual({ canRead: true });
    expect(await runner.run(tx => contract.getProductImageAccess({ productId: privateProduct.id, imageId: privateImage.id.toString(), actorOrNull: actor(second.account.id, second.workshop.id, 'admin') }, tx)))
      .toEqual({ canRead: false });
    expect(await runner.run(tx => contract.getProductImageAccess({ productId: privateProduct.id, imageId: publicImage.id.toString(), actorOrNull: null }, tx)))
      .toEqual({ canRead: false });

    await db.workshop.update({ where: { id: first.workshop.id }, data: { status: 'suspended' } });
    expect((await runner.run(tx => queries.listPublicProducts({ categoryId: category.id, page: 1, limit: 10 }, tx))).data).toEqual([]);
    expect(await runner.run(tx => contract.getProductImageAccess({ productId: publicProduct.id, imageId: publicImage.id.toString(), actorOrNull: null }, tx)))
      .toEqual({ canRead: false });
  });

  it('serializes concurrent locks on the same Product row', async () => {
    const category = await newCategory();
    const { workshop } = await newWorkshop();
    const batch = await newBatch(workshop.id);
    const product = await newProduct({ workshopId: workshop.id, batchId: batch.id, categoryId: BigInt(category.id) });
    const events: string[] = [];
    let markLocked!: () => void;
    let markSecondStarted!: () => void;
    let releaseFirst!: () => void;
    const locked = new Promise<void>(resolve => { markLocked = resolve; });
    const secondStarted = new Promise<void>(resolve => { markSecondStarted = resolve; });
    const hold = new Promise<void>(resolve => { releaseFirst = resolve; });
    const first = runner.run(async tx => {
      await products.lockById(product.id, tx);
      events.push('first locked');
      markLocked();
      await hold;
      events.push('first released');
    });
    await locked;
    const second = runner.run(async tx => {
      events.push('second waiting');
      markSecondStarted();
      await products.lockById(product.id, tx);
      events.push('second locked');
    });
    await secondStarted;
    await sleep(100);
    expect(events).toEqual(['first locked', 'second waiting']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(['first locked', 'second waiting', 'first released', 'second locked']);
  });
});
