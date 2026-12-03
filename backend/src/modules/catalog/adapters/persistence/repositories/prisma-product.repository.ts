import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { Product } from '../../../domain/entities/product.entity';
import type { IProductRepository } from '../../../application/ports/repositories/catalog-repositories.port';
import { catalogIdToBigInt, productFromRows } from '../mappers/catalog-persistence.mapper';
import { lockCatalogProductQuery } from '../queries/catalog.queries';

@Injectable()
export class PrismaProductRepository implements IProductRepository {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async create(product: Product, tx: TransactionContext): Promise<Product> {
    const client = this.runner.getClient(tx);
    const row = await client.product.create({
      data: {
        workshop_id: catalogIdToBigInt(product.workshop_id), batch_id: catalogIdToBigInt(product.batch_id),
        category_id: catalogIdToBigInt(product.category_id), name: product.name, price: product.price,
        description: product.description, status: product.status, published_at: product.published_at,
      },
    });
    return productFromRows(row, product.image_ids.map(catalogIdToBigInt));
  }

  async lockById(productId: Id, tx: TransactionContext): Promise<Product | null> {
    const client = this.runner.getClient(tx);
    const rows = await client.$queryRaw<Array<{ id: bigint }>>(lockCatalogProductQuery(catalogIdToBigInt(productId)));
    if (rows.length === 0) return null;
    const id = rows[0].id;
    const [row, images] = await Promise.all([
      client.product.findUnique({ where: { id } }),
      client.image.findMany({ where: { context_type: 'product', context_id: id, is_attached: true }, select: { id: true }, orderBy: { id: 'asc' } }),
    ]);
    return row ? productFromRows(row, images.map(image => image.id)) : null;
  }

  async update(product: Product, tx: TransactionContext): Promise<Product> {
    const row = await this.runner.getClient(tx).product.update({
      where: { id: catalogIdToBigInt(product.id) },
      data: {
        batch_id: catalogIdToBigInt(product.batch_id), category_id: catalogIdToBigInt(product.category_id),
        name: product.name, price: product.price, description: product.description,
        status: product.status, published_at: product.published_at,
      },
    });
    return productFromRows(row, product.image_ids.map(catalogIdToBigInt));
  }

  /** Product rows have no product-specific references in the current schema; status rules still restrict deletion to drafts. */
  async isReferenced(_productId: Id, _tx: TransactionContext): Promise<boolean> { return false; }

  async delete(productId: Id, tx: TransactionContext): Promise<void> {
    // Media has already detached these images through its contract in this transaction.
    await this.runner.getClient(tx).product.delete({ where: { id: catalogIdToBigInt(productId) } });
  }
}

