import { describe, expect, it, vi } from 'vitest';
import type { TransactionContext } from '../../../../src/common/application/ports/transaction-runner';
import { CatalogService } from '../../../../src/modules/catalog/application/services/catalog.service';
import type { ICatalogQueryPort } from '../../../../src/modules/catalog/application/ports/queries/catalog-query.port';

const tx = Object.freeze({}) as TransactionContext;

describe('CatalogService public contract implementation', () => {
  it('deduplicates and numerically sorts eligible workshop IDs for an active category', async () => {
    const queries = {
      findCategoryStatus: vi.fn().mockResolvedValue({ isActive: true }),
      findEligibleWorkshopIds: vi.fn().mockResolvedValue(['10', '2', '10']),
    } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);
    await expect(service.findEligibleWorkshopIds({ categoryId: '5' }, tx)).resolves.toEqual(['2', '10']);
    expect(queries.findCategoryStatus).toHaveBeenCalledWith('5', tx);
    expect(queries.findEligibleWorkshopIds).toHaveBeenCalledWith('5', tx);
  });

  it('rejects a missing or inactive category in findEligibleWorkshopIds', async () => {
    const queries = {
      findCategoryStatus: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ isActive: false }),
      findEligibleWorkshopIds: vi.fn(),
    } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);

    await expect(service.findEligibleWorkshopIds({ categoryId: '999' }, tx))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    await expect(service.findEligibleWorkshopIds({ categoryId: '5' }, tx))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(queries.findEligibleWorkshopIds).not.toHaveBeenCalled();
  });

  it('rejects an inactive/missing category or an ineligible workshop set in assertEligibleWorkshops', async () => {
    const queries = {
      findCategoryStatus: vi.fn()
        .mockResolvedValueOnce({ isActive: false })
        .mockResolvedValueOnce({ isActive: true }),
      areEligibleWorkshops: vi.fn().mockResolvedValue(false),
    } as unknown as ICatalogQueryPort;
    const service = new CatalogService(queries);

    await expect(service.assertEligibleWorkshops({ categoryId: '5', workshopIds: ['2'] }, tx))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(queries.areEligibleWorkshops).not.toHaveBeenCalled();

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
