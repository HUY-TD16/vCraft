import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma/client';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { Category } from '../../../domain/entities/category.entity';
import type { ICategoryRepository } from '../../../application/ports/repositories/catalog-repositories.port';
import { catalogIdToBigInt, categoryFromRow } from '../mappers/catalog-persistence.mapper';
import { lockCatalogCategoryQuery } from '../queries/catalog.queries';

@Injectable()
export class PrismaCategoryRepository implements ICategoryRepository {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async create(category: Category, tx: TransactionContext): Promise<Category> {
    try {
      const row = await this.runner.getClient(tx).category.create({ data: { name: category.name, is_active: category.is_active } });
      return categoryFromRow(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BusinessRuleException('NAME_TAKEN');
      }
      throw error;
    }
  }

  async lockById(categoryId: Id, tx: TransactionContext): Promise<Category | null> {
    const client = this.runner.getClient(tx);
    const rows = await client.$queryRaw<Array<{ id: bigint }>>(lockCatalogCategoryQuery(catalogIdToBigInt(categoryId)));
    if (rows.length === 0) return null;
    const row = await client.category.findUnique({ where: { id: rows[0].id } });
    return row ? categoryFromRow(row) : null;
  }

  async update(category: Category, tx: TransactionContext): Promise<Category> {
    try {
      const row = await this.runner.getClient(tx).category.update({
        where: { id: catalogIdToBigInt(category.id) },
        data: { name: category.name, is_active: category.is_active },
      });
      return categoryFromRow(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BusinessRuleException('NAME_TAKEN');
      }
      throw error;
    }
  }

  async isReferenced(categoryId: Id, tx: TransactionContext): Promise<boolean> {
    const id = catalogIdToBigInt(categoryId);
    const client = this.runner.getClient(tx);
    const [products, quoteRequests] = await Promise.all([
      client.product.count({ where: { category_id: id } }),
      client.quoteRequest.count({ where: { category_id: id } }),
    ]);
    return products > 0 || quoteRequests > 0;
  }

  async delete(categoryId: Id, tx: TransactionContext): Promise<void> {
    try {
      await this.runner.getClient(tx).category.delete({ where: { id: catalogIdToBigInt(categoryId) } });
    } catch (error) {
      // A concurrent Product/QuoteRequest may have referenced this category after the count check.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new BusinessRuleException('RESOURCE_IN_USE');
      }
      throw error;
    }
  }
}

