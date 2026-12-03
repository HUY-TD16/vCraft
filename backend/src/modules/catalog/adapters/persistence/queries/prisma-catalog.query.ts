import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id, TrustedActor } from '../../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../../common/application/types/pagination';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { Prisma } from '../../../../../generated/prisma/client';
import type { CatalogProductRecord, CategoryQuery, OwnProductQuery, PublicProductQuery } from '../../../application/dtos/catalog-use-case.dtos';
import type { ICatalogQueryPort } from '../../../application/ports/queries/catalog-query.port';
import type { Category } from '../../../domain/entities/category.entity';
import { catalogBigIntToId, catalogIdToBigInt, catalogProductRecordFromRows, categoryFromRow } from '../mappers/catalog-persistence.mapper';

const productRelations = { category: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } }, batch: { select: { id: true, name: true, status: true, qr_token: true } } } as const;
const publicEligibility = { status: 'published', workshop: { status: 'active' }, batch: { status: 'published' } } as const;
type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productRelations }>;

@Injectable()
export class PrismaCatalogQuery implements ICatalogQueryPort {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async findCategories(input: CategoryQuery, tx: TransactionContext): Promise<readonly Category[]> {
    const rows = await this.runner.getClient(tx).category.findMany({
      where: { ...(input.isActive === undefined ? {} : { is_active: input.isActive }), ...(input.search ? { name: { contains: input.search, mode: 'insensitive' as const } } : {}) },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map(categoryFromRow);
  }

  async listPublicProducts(input: Required<Pick<PublicProductQuery, 'page' | 'limit'>> & PublicProductQuery, tx: TransactionContext): Promise<PageResult<CatalogProductRecord>> {
    const client = this.runner.getClient(tx);
    const where = {
      ...publicEligibility,
      ...(input.categoryId ? { category_id: catalogIdToBigInt(input.categoryId) } : {}),
      ...(input.workshopId ? { workshop_id: catalogIdToBigInt(input.workshopId) } : {}),
    };
    const [total, rows] = await Promise.all([
      client.product.count({ where }),
      client.product.findMany({ where, include: productRelations, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], skip: (input.page - 1) * input.limit, take: input.limit }),
    ]);
    const records = await this.attachImages(rows, tx);
    return Object.freeze({
      data: Object.freeze(records),
      pagination: Object.freeze({ page: input.page, limit: input.limit, total_records: total, total_pages: Math.ceil(total / input.limit) }),
    });
  }

  async findPublicProduct(productId: Id, tx: TransactionContext): Promise<CatalogProductRecord | null> {
    const row = await this.runner.getClient(tx).product.findFirst({ where: { id: catalogIdToBigInt(productId), ...publicEligibility }, include: productRelations });
    if (!row) return null;
    return (await this.attachImages([row], tx))[0] ?? null;
  }

  async listOwnProducts(input: OwnProductQuery & { workshopId: Id }, tx: TransactionContext): Promise<readonly CatalogProductRecord[]> {
    const rows = await this.runner.getClient(tx).product.findMany({
      where: {
        workshop_id: catalogIdToBigInt(input.workshopId),
        ...(input.status ? { status: input.status } : {}),
        ...(input.categoryId ? { category_id: catalogIdToBigInt(input.categoryId) } : {}),
        ...(input.batchId ? { batch_id: catalogIdToBigInt(input.batchId) } : {}),
        ...(input.search ? { name: { contains: input.search, mode: 'insensitive' as const } } : {}),
      },
      include: productRelations, orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
    });
    return this.attachImages(rows, tx);
  }

  async findOwnProduct(productId: Id, workshopId: Id, tx: TransactionContext): Promise<CatalogProductRecord | null> {
    const row = await this.runner.getClient(tx).product.findFirst({ where: { id: catalogIdToBigInt(productId), workshop_id: catalogIdToBigInt(workshopId) }, include: productRelations });
    if (!row) return null;
    return (await this.attachImages([row], tx))[0] ?? null;
  }

  async findEligibleWorkshopIds(categoryId: Id, tx: TransactionContext): Promise<readonly Id[]> {
    const rows = await this.runner.getClient(tx).product.findMany({
      where: { category_id: catalogIdToBigInt(categoryId), ...publicEligibility }, select: { workshop_id: true }, distinct: ['workshop_id'], orderBy: { workshop_id: 'asc' },
    });
    return rows.map(row => catalogBigIntToId(row.workshop_id));
  }

  async areEligibleWorkshops(input: { categoryId: Id; workshopIds: readonly Id[] }, tx: TransactionContext): Promise<boolean> {
    const ids = [...new Set(input.workshopIds)].map(catalogIdToBigInt);
    if (ids.length === 0 || ids.length !== input.workshopIds.length) return false;
    const rows = await this.runner.getClient(tx).product.findMany({
      where: { category_id: catalogIdToBigInt(input.categoryId), workshop_id: { in: ids }, ...publicEligibility },
      select: { workshop_id: true }, distinct: ['workshop_id'],
    });
    return rows.length === ids.length;
  }

  async getProductImageAccess(input: { productId: Id; imageId: Id; actorOrNull: TrustedActor | null }, tx: TransactionContext): Promise<{ canRead: boolean }> {
    const imageId = catalogIdToBigInt(input.imageId);
    const productId = catalogIdToBigInt(input.productId);
    const image = await this.runner.getClient(tx).image.findFirst({
      where: { id: imageId, context_type: 'product', context_id: productId, is_attached: true, storage_state: 'ready' },
      select: { id: true },
    });
    // Image ownership is represented by context_type/context_id, not a Prisma relation.
    if (!image) return { canRead: false };
    const product = await this.runner.getClient(tx).product.findUnique({ where: { id: productId }, select: { workshop_id: true, status: true, workshop: { select: { status: true } }, batch: { select: { status: true } } } });
    if (!product) return { canRead: false };
    if (product.status === 'published' && product.workshop.status === 'active' && product.batch.status === 'published') return { canRead: true };
    const actor = input.actorOrNull;
    // SEC-10: Admin cannot read images of unpublished products; only the owning Artisan can.
    return { canRead: actor?.role === 'artisan' && actor.workshopId === catalogBigIntToId(product.workshop_id) };
  }

  private async attachImages(rows: readonly ProductWithRelations[], tx: TransactionContext): Promise<CatalogProductRecord[]> {
    if (rows.length === 0) return [];
    const client = this.runner.getClient(tx);
    const ids = rows.map(row => row.id);
    const images = await client.image.findMany({
      where: { context_type: 'product', context_id: { in: ids }, is_attached: true, storage_state: 'ready' },
      select: { context_id: true, id: true }, orderBy: { id: 'asc' },
    });
    const byProduct = new Map<bigint, bigint[]>();
    for (const image of images) {
      if (image.context_id === null) continue;
      const list = byProduct.get(image.context_id) ?? [];
      list.push(image.id);
      byProduct.set(image.context_id, list);
    }
    return rows.map(row => catalogProductRecordFromRows(row, byProduct.get(row.id) ?? []));
  }
}

