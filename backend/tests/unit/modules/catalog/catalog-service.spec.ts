import { describe, expect, it, vi } from 'vitest';
import type { TransactionContext } from '../../../../src/common/application/ports/transaction-runner';
import { CatalogService } from '../../../../src/modules/catalog/application/services/catalog.service';
import type { ICatalogQueryPort } from '../../../../src/modules/catalog/application/ports/queries/catalog-query.port';

const tx = Object.freeze({}) as TransactionContext;

describe('CatalogService public contract implementation', () => {
  it('deduplicates and numerically sorts eligible workshop IDs', async () => {
    const queries = { findEligibleWorkshopIds: vi.fn().mockResolvedValue(['10', '2', '10']) } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);
    await expect(service.findEligibleWorkshopIds({ categoryId: '5' }, tx)).resolves.toEqual(['2', '10']);
    expect(queries.findEligibleWorkshopIds).toHaveBeenCalledWith('5', tx);
  });

  it('rejects a set containing an ineligible workshop with the documented error', async () => {
    const queries = { areEligibleWorkshops: vi.fn().mockResolvedValue(false) } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);
    await expect(service.assertEligibleWorkshops({ categoryId: '5', workshopIds: ['2', '3'] }, tx))
      .rejects.toMatchObject({ code: 'NO_ELIGIBLE_WORKSHOP' });
    expect(queries.areEligibleWorkshops).toHaveBeenCalledWith({ categoryId: '5', workshopIds: ['2', '3'] }, tx);
  });

  it('returns product image access from the query port without opening another transaction', async () => {
    const result = { canRead: false };
    const queries = { getProductImageAccess: vi.fn().mockResolvedValue(result) } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);
    const input = { productId: '11', imageId: '22', actorOrNull: null };
    await expect(service.getProductImageAccess(input, tx)).resolves.toBe(result);
    expect(queries.getProductImageAccess).toHaveBeenCalledWith(input, tx);
  });
});
