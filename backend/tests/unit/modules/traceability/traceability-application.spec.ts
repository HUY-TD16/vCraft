import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedActor } from '../../../../src/common/application/types/contract-types';
import { BusinessRuleException } from '../../../../src/common/domain/errors/business-rule.exception';
import type { IMediaContract } from '../../../../src/modules/media/public/contracts/media.contract';
import type { IWorkshopContract } from '../../../../src/modules/workshops/public/contracts/workshop.contract';
import { Batch } from '../../../../src/modules/traceability/domain/entities/batch.entity';
import { JournalEditHistory } from '../../../../src/modules/traceability/domain/entities/journal-edit-history.entity';
import { JournalEntry } from '../../../../src/modules/traceability/domain/entities/journal-entry.entity';
import type { BatchProps } from '../../../../src/modules/traceability/domain/entities/batch.entity';
import type { JournalEntryProps } from '../../../../src/modules/traceability/domain/entities/journal-entry.entity';
import type { IBatchRepository, IJournalEditHistoryRepository, IJournalEntryRepository } from '../../../../src/modules/traceability/application/ports/repositories/traceability-repositories.port';
import type { ITraceabilityQueryPort } from '../../../../src/modules/traceability/application/ports/queries/traceability-query.port';
import type { IMediaContractResolver, IWorkshopContractResolver } from '../../../../src/modules/traceability/application/ports/contract-resolvers.port';
import { CreateBatchUseCase } from '../../../../src/modules/traceability/application/use-cases/create-batch.use-case';
import { RenameBatchUseCase } from '../../../../src/modules/traceability/application/use-cases/rename-batch.use-case';
import { PublishBatchUseCase } from '../../../../src/modules/traceability/application/use-cases/publish-batch.use-case';
import { CreateJournalEntryUseCase } from '../../../../src/modules/traceability/application/use-cases/create-journal-entry.use-case';
import { EditJournalEntryUseCase } from '../../../../src/modules/traceability/application/use-cases/edit-journal-entry.use-case';
import { DeleteJournalEntryUseCase } from '../../../../src/modules/traceability/application/use-cases/delete-journal-entry.use-case';
import { ListBatchJournalEntriesUseCase } from '../../../../src/modules/traceability/application/use-cases/list-batch-journal-entries.use-case';
import { ListJournalHistoryUseCase } from '../../../../src/modules/traceability/application/use-cases/list-journal-history.use-case';
import { GetJournalHistoryUseCase } from '../../../../src/modules/traceability/application/use-cases/get-journal-history.use-case';
import { GetPublicTraceUseCase } from '../../../../src/modules/traceability/application/use-cases/get-public-trace.use-case';
import { ListArtisanBatchesUseCase } from '../../../../src/modules/traceability/application/use-cases/list-artisan-batches.use-case';
import { GetArtisanBatchUseCase } from '../../../../src/modules/traceability/application/use-cases/get-artisan-batch.use-case';
import { ListAdminBatchesUseCase } from '../../../../src/modules/traceability/application/use-cases/list-admin-batches.use-case';
import { GetAdminBatchUseCase } from '../../../../src/modules/traceability/application/use-cases/get-admin-batch.use-case';
import { normalizeTraceabilityPagination } from '../../../../src/modules/traceability/application/helpers/traceability-pagination.helper';
import { MockTransactionRunner } from '../../../support/mocks/transaction-runner.mock';

const NOW = new Date('2026-11-30T10:00:00.000Z');
const ARTISAN: AuthenticatedActor = {
  accountId: '11', role: 'artisan', workshopId: '7', authVersion: 1, sessionId: 's', sessionLevel: 'normal',
};
const OTHER_ARTISAN: AuthenticatedActor = { ...ARTISAN, accountId: '12', workshopId: '8' };
const ADMIN: AuthenticatedActor = {
  accountId: '2', role: 'admin', workshopId: null, authVersion: 1, sessionId: 'a', sessionLevel: 'normal',
};
const TEMP_ARTISAN: AuthenticatedActor = { ...ARTISAN, sessionLevel: 'temp_password' };
const imageDto = { id: '101', thumbnail_url: '/thumb', display_url: '/display' };
const pagination = { page: 1, limit: 20, total_records: 1, total_pages: 1 };

function makeBatch(overrides: Partial<BatchProps> = {}) {
  return Batch.reconstitute({
    id: '90', workshop_id: '7', name: 'Lô 90', qr_token: 'secure-token', status: 'draft',
    published_at: null, created_at: NOW, updated_at: NOW, ...overrides,
  });
}

function makeEntry(overrides: Partial<JournalEntryProps> = {}) {
  return JournalEntry.reconstitute({
    id: '91', batch_id: '90', performed_by: '11', stage: 'Tạo hình', performed_at: NOW,
    notes: null, image_ids: ['101', '102'], created_at: NOW, updated_at: NOW, ...overrides,
  });
}

function codeOf(error: unknown): string | undefined {
  return error instanceof BusinessRuleException ? error.code : undefined;
}

function mediaResolver(media: IMediaContract): IMediaContractResolver {
  return { get: () => media };
}

describe('Traceability application use cases', () => {
  let txRunner: MockTransactionRunner;

  beforeEach(() => {
    txRunner = new MockTransactionRunner();
  });

  it('creates a draft batch with a generated token and the actor workshop', async () => {
    const saved = makeBatch({ id: '91' });
    const batches: IBatchRepository = {
      createDraft: vi.fn(async () => saved),
      lockById: vi.fn(), update: vi.fn(), countJournalEntries: vi.fn(),
    };
    const createToken = vi.fn(() => 'generated-qr-token');
    const result = await new CreateBatchUseCase(txRunner, batches, createToken).execute({
      actor: ARTISAN, name: 'Lô mới', now: NOW,
    });

    expect(result).toBe(saved);
    expect(createToken).toHaveBeenCalledOnce();
    expect(batches.createDraft).toHaveBeenCalledWith(expect.objectContaining({
      workshop_id: '7', name: 'Lô mới', qr_token: 'generated-qr-token', status: 'draft',
    }), txRunner.contexts[0]);
  });

  it('rejects temporary-password sessions before starting a transaction', async () => {
    const batches = { createDraft: vi.fn() } as unknown as IBatchRepository;
    await expect(new CreateBatchUseCase(txRunner, batches).execute({ actor: TEMP_ARTISAN, name: 'Lô' }))
      .rejects.toMatchObject({ code: 'TEMP_PASSWORD_RESTRICTED' });
    expect(txRunner.contexts).toHaveLength(0);
    expect(batches.createDraft).not.toHaveBeenCalled();
  });

  it('renames only an owned draft; a foreign batch is hidden as not found', async () => {
    const draft = makeBatch();
    const batches: IBatchRepository = {
      createDraft: vi.fn(), lockById: vi.fn(async () => draft),
      update: vi.fn(async (batch) => batch), countJournalEntries: vi.fn(),
    };
    const result = await new RenameBatchUseCase(txRunner, batches).execute({
      actor: ARTISAN, batchId: draft.id, name: 'Tên mới', now: NOW,
    });
    expect(result.name).toBe('Tên mới');
    expect(batches.update).toHaveBeenCalledOnce();

    await expect(new RenameBatchUseCase(txRunner, {
      ...batches, lockById: vi.fn(async () => makeBatch({ workshop_id: '8' })),
    }).execute({ actor: ARTISAN, batchId: draft.id, name: 'Không được sửa' }))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });

    const published = makeBatch({ status: 'published', published_at: NOW });
    await expect(new RenameBatchUseCase(txRunner, {
      ...batches, lockById: vi.fn(async () => published),
    }).execute({ actor: ARTISAN, batchId: published.id, name: 'Không được sửa' }))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('publishes with at least one journal and does not rewrite an already published batch', async () => {
    const draft = makeBatch();
    const batches: IBatchRepository = {
      createDraft: vi.fn(), lockById: vi.fn(async () => draft),
      update: vi.fn(async (batch) => batch), countJournalEntries: vi.fn(async () => 1),
    };
    const result = await new PublishBatchUseCase(txRunner, batches).execute({ actor: ARTISAN, batchId: '90', now: NOW });
    expect(result.status).toBe('published');
    expect(result.published_at?.toISOString()).toBe(NOW.toISOString());
    expect(batches.update).toHaveBeenCalledOnce();

    const published = makeBatch({ status: 'published', published_at: NOW });
    const repeated: IBatchRepository = {
      ...batches, lockById: vi.fn(async () => published), update: vi.fn(), countJournalEntries: vi.fn(),
    };
    expect(await new PublishBatchUseCase(txRunner, repeated).execute({ actor: ARTISAN, batchId: '90' })).toBe(published);
    expect(repeated.countJournalEntries).not.toHaveBeenCalled();
    expect(repeated.update).not.toHaveBeenCalled();

    const empty: IBatchRepository = { ...batches, countJournalEntries: vi.fn(async () => 0), update: vi.fn() };
    await expect(new PublishBatchUseCase(txRunner, empty).execute({ actor: ARTISAN, batchId: '90' }))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(empty.update).not.toHaveBeenCalled();
  });

  it('creates a journal entry and attaches its image IDs through Media in the same transaction', async () => {
    const entry = makeEntry();
    const batchRepo = { lockById: vi.fn(async () => makeBatch()) } as unknown as IBatchRepository;
    const entryRepo = {
      create: vi.fn(async () => entry), lockById: vi.fn(), update: vi.fn(), delete: vi.fn(),
    } as unknown as IJournalEntryRepository;
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(), getImageDto: vi.fn(),
    };
    const result = await new CreateJournalEntryUseCase(txRunner, batchRepo, entryRepo, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90',
      write: { stage: 'Tạo hình', performed_at: NOW, notes: null, image_ids: ['102', '101'] }, now: NOW,
    });

    expect(result).toBe(entry);
    expect(media.replaceImages).toHaveBeenCalledWith(expect.objectContaining({
      contextType: 'journal_entry', contextId: '91', workshopId: '7', imageIds: ['101', '102'], actor: ARTISAN,
    }), txRunner.contexts[0]);

    const foreignBatchRepo = { lockById: vi.fn(async () => makeBatch({ workshop_id: '8' })) } as unknown as IBatchRepository;
    await expect(new CreateJournalEntryUseCase(txRunner, foreignBatchRepo, entryRepo, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90',
      write: { stage: 'Tạo hình', performed_at: NOW, notes: null, image_ids: ['101'] },
    })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(media.replaceImages).toHaveBeenCalledOnce();
  });

  it('snapshots a published journal and retains old images before replacing current images', async () => {
    const order: string[] = [];
    const entry = makeEntry();
    const updated = makeEntry({ stage: 'Tráng men', image_ids: ['103'] });
    const batchRepo = { lockById: vi.fn(async () => makeBatch({ status: 'published', published_at: NOW })) } as unknown as IBatchRepository;
    const entryRepo: IJournalEntryRepository = {
      create: vi.fn(), lockById: vi.fn(async () => entry), update: vi.fn(async () => (order.push('update'), updated)), delete: vi.fn(),
    };
    const history = JournalEditHistory.reconstitute({
      id: '120', journal_entry_id: '91', edited_by: '11', prev_stage: 'Tạo hình',
      prev_performed_at: NOW, prev_notes: null, edited_at: NOW, image_ids: ['101', '102'],
    });
    const historyRepo: IJournalEditHistoryRepository = {
      create: vi.fn(async (snapshot) => {
        order.push('history');
        expect(snapshot.image_ids).toEqual(['101', '102']);
        return { ...snapshot, id: '120' } as typeof history;
      }),
    };
    const media: IMediaContract = {
      replaceImages: vi.fn(async () => { order.push('replace'); }),
      retainHistoryImages: vi.fn(async () => { order.push('retain'); }),
      attachInitialWorkshopScope: vi.fn(), getImageDto: vi.fn(),
    };
    const result = await new EditJournalEntryUseCase(
      txRunner, batchRepo, entryRepo, historyRepo, mediaResolver(media),
    ).execute({
      actor: ARTISAN, batchId: '90', entryId: '91',
      write: { stage: 'Tráng men', performed_at: NOW, notes: null, image_ids: ['103'] }, now: NOW,
    });

    expect(result).toBe(updated);
    expect(order).toEqual(['history', 'retain', 'replace', 'update']);
    expect(media.retainHistoryImages).toHaveBeenCalledWith({
      historyId: '120', entryId: '91', imageIds: ['101', '102'],
    }, txRunner.contexts[0]);
  });

  it('edits a draft journal without creating an edit-history row', async () => {
    const entry = makeEntry();
    const updated = makeEntry({ stage: 'Tráng men', image_ids: ['103'] });
    const batches = { lockById: vi.fn(async () => makeBatch()) } as unknown as IBatchRepository;
    const entries: IJournalEntryRepository = {
      create: vi.fn(), lockById: vi.fn(async () => entry), update: vi.fn(async () => updated), delete: vi.fn(),
    };
    const histories: IJournalEditHistoryRepository = { create: vi.fn() };
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(), getImageDto: vi.fn(),
    };
    const result = await new EditJournalEntryUseCase(
      txRunner, batches, entries, histories, mediaResolver(media),
    ).execute({
      actor: ARTISAN, batchId: '90', entryId: '91',
      write: { stage: 'Tráng men', performed_at: NOW, notes: null, image_ids: ['103'] }, now: NOW,
    });
    expect(result).toBe(updated);
    expect(histories.create).not.toHaveBeenCalled();
    expect(media.retainHistoryImages).not.toHaveBeenCalled();
    expect(media.replaceImages).toHaveBeenCalledOnce();
  });

  it('does not delete a journal entry from a published batch', async () => {
    const batchRepo = { lockById: vi.fn(async () => makeBatch({ status: 'published', published_at: NOW })) } as unknown as IBatchRepository;
    const entry = makeEntry();
    const entryRepo = { lockById: vi.fn(async () => entry), delete: vi.fn() } as unknown as IJournalEntryRepository;
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(), getImageDto: vi.fn(),
    };
    await expect(new DeleteJournalEntryUseCase(txRunner, batchRepo, entryRepo, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90', entryId: '91',
    })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(media.replaceImages).not.toHaveBeenCalled();
    expect(entryRepo.delete).not.toHaveBeenCalled();
  });

  it('detaches images before deleting a journal entry from a draft batch', async () => {
    const order: string[] = [];
    const batches = { lockById: vi.fn(async () => makeBatch()) } as unknown as IBatchRepository;
    const entryRepo: IJournalEntryRepository = {
      create: vi.fn(), lockById: vi.fn(async () => makeEntry()), update: vi.fn(),
      delete: vi.fn(async () => { order.push('delete'); }),
    };
    const media: IMediaContract = {
      replaceImages: vi.fn(async () => { order.push('detach'); }),
      retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(), getImageDto: vi.fn(),
    };
    await new DeleteJournalEntryUseCase(txRunner, batches, entryRepo, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90', entryId: '91',
    });
    expect(order).toEqual(['detach', 'delete']);
    expect(media.replaceImages).toHaveBeenCalledWith(expect.objectContaining({ imageIds: [] }), txRunner.contexts[0]);
  });

  it('returns journal images only after verifying the batch reader and shares the transaction with Media', async () => {
    const batch = makeBatch();
    const entry = makeEntry();
    const queries = {
      findBatchById: vi.fn(async () => batch),
      findJournalEntries: vi.fn(async () => ({ data: [entry], pagination })),
    } as unknown as ITraceabilityQueryPort;
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(),
      getImageDto: vi.fn(async ({ imageId }) => ({ ...imageDto, id: imageId })),
    };
    const result = await new ListBatchJournalEntriesUseCase(txRunner, queries, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90', page: 1, limit: 20,
    });
    expect(result.data[0].images.map((image) => image.id)).toEqual(['101', '102']);
    expect(media.getImageDto).toHaveBeenCalledTimes(2);
    expect(media.getImageDto).toHaveBeenCalledWith(expect.objectContaining({ actorOrNull: ARTISAN, historyId: null }), txRunner.contexts[0]);

    const foreignQueries = { ...queries, findBatchById: vi.fn(async () => makeBatch({ workshop_id: '8' })) } as unknown as ITraceabilityQueryPort;
    await expect(new ListBatchJournalEntriesUseCase(txRunner, foreignQueries, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90',
    })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('serves Artisan/Admin batch reads and enforces their roles', async () => {
    const batch = makeBatch();
    const queryPort = {
      findArtisanBatches: vi.fn(async () => ({ data: [batch], pagination })),
      findAdminBatches: vi.fn(async () => ({ data: [{ batch, workshop: { id: '7', name: 'Xưởng' } }], pagination })),
      findBatchById: vi.fn(async () => batch),
    } as unknown as ITraceabilityQueryPort;
    const expectedDto = {
      id: batch.id, name: batch.name, status: batch.status, qr_token: batch.qr_token,
      trace_url: null, published_at: null,
      created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
    };
    const artisanPage = await new ListArtisanBatchesUseCase(txRunner, queryPort).execute({ actor: ARTISAN });
    expect(artisanPage.data[0]).toEqual(expectedDto);
    expect(artisanPage.pagination).toEqual(pagination);
    expect(queryPort.findArtisanBatches).toHaveBeenCalledWith({
      workshopId: '7', status: undefined, search: undefined, page: 1, limit: 20,
    }, txRunner.contexts[0]);
    expect(await new GetArtisanBatchUseCase(txRunner, queryPort).execute({ actor: ARTISAN, batchId: '90' }))
      .toEqual(expectedDto);
    expect((await new ListAdminBatchesUseCase(txRunner, queryPort).execute({ actor: ADMIN })).data[0].workshop.name)
      .toBe('Xưởng');

    const workshops: IWorkshopContract = {
      lockAndAssertActive: vi.fn(), getWorkshopSummary: vi.fn(async () => ({
        id: '7', name: 'Xưởng', status: 'active', isProfilePublic: true,
      })),
      createWorkshop: vi.fn(), changeStatus: vi.fn(), getProfileImageAccess: vi.fn(), canManageImageTarget: vi.fn(),
    };
    const resolver: IWorkshopContractResolver = { get: () => workshops };
    expect((await new GetAdminBatchUseCase(txRunner, queryPort, resolver).execute({ actor: ADMIN, batchId: '90' })).workshop.name)
      .toBe('Xưởng');
    await expect(new ListAdminBatchesUseCase(txRunner, queryPort).execute({ actor: ARTISAN }))
      .rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
    await expect(new GetArtisanBatchUseCase(txRunner, queryPort).execute({ actor: ADMIN, batchId: '90' }))
      .rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
  });

  it('rejects invalid pagination and applies shared defaults', () => {
    expect(normalizeTraceabilityPagination()).toEqual({ page: 1, limit: 20 });
    expect(() => normalizeTraceabilityPagination(0, 20)).toThrowError(BusinessRuleException);
    expect(() => normalizeTraceabilityPagination(1, 101)).toThrowError(BusinessRuleException);
  });

  it('allows owner/Admin to read history and rejects an Artisan from another workshop', async () => {
    const batch = makeBatch({ status: 'published', published_at: NOW });
    const entry = makeEntry();
    const record = {
      history: JournalEditHistory.reconstitute({
        id: '120', journal_entry_id: entry.id, edited_by: '11', prev_stage: 'Tạo hình',
        prev_performed_at: NOW, prev_notes: null, edited_at: NOW, image_ids: ['101'],
      }),
      editor: { id: '11', display_name: 'Artisan' },
    };
    const queries = {
      findBatchById: vi.fn(async () => batch),
      findJournalEntryById: vi.fn(async () => entry),
      findJournalHistory: vi.fn(async () => ({ data: [record], pagination })),
      findJournalHistoryById: vi.fn(async () => record),
    } as unknown as ITraceabilityQueryPort;
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(),
      getImageDto: vi.fn(async () => imageDto),
    };
    const list = new ListJournalHistoryUseCase(txRunner, queries, mediaResolver(media));
    expect((await list.execute({ actor: ARTISAN, batchId: '90', entryId: '91' })).data[0].edited_by.display_name)
      .toBe('Artisan');
    expect((await list.execute({ actor: ADMIN, batchId: '90', entryId: '91' })).data).toHaveLength(1);

    const foreign = { ...queries, findBatchById: vi.fn(async () => makeBatch({ workshop_id: '8' })) } as unknown as ITraceabilityQueryPort;
    await expect(new GetJournalHistoryUseCase(txRunner, foreign, mediaResolver(media)).execute({
      actor: ARTISAN, batchId: '90', entryId: '91', historyId: '120',
    })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('publishes only public trace fields and suppresses a hidden or suspended workshop profile link', async () => {
    const batch = makeBatch({ status: 'published', published_at: NOW });
    const entry = makeEntry();
    const queries = {
      findPublishedBatchByQrToken: vi.fn(async () => batch),
      findJournalEntries: vi.fn(async () => ({ data: [entry], pagination })),
      findLatestTraceUpdateAt: vi.fn(async () => NOW),
    } as unknown as ITraceabilityQueryPort;
    const workshops: IWorkshopContract = {
      lockAndAssertActive: vi.fn(), getWorkshopSummary: vi.fn(async () => ({
        id: '7', name: 'Xưởng', status: 'suspended', isProfilePublic: true,
      })),
      createWorkshop: vi.fn(), changeStatus: vi.fn(), getProfileImageAccess: vi.fn(), canManageImageTarget: vi.fn(),
    };
    const media: IMediaContract = {
      replaceImages: vi.fn(), retainHistoryImages: vi.fn(), attachInitialWorkshopScope: vi.fn(),
      getImageDto: vi.fn(async ({ imageId }) => ({ ...imageDto, id: imageId })),
    };
    const result = await new GetPublicTraceUseCase(
      txRunner, queries, { get: () => workshops } satisfies IWorkshopContractResolver, mediaResolver(media),
    ).execute({ qrToken: 'secure-token' });

    expect(result.workshop.profile_url).toBeNull();
    expect(result.workshop.is_profile_available).toBe(false);
    expect(result.journal_entries[0].images).toHaveLength(2);
    expect(result).not.toHaveProperty('workshop.id');

    const draftQuery = { ...queries, findPublishedBatchByQrToken: vi.fn(async () => makeBatch()) } as unknown as ITraceabilityQueryPort;
    await expect(new GetPublicTraceUseCase(
      txRunner, draftQuery, { get: () => workshops }, mediaResolver(media),
    ).execute({ qrToken: 'draft-token' })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });

    const missingQuery = { ...queries, findPublishedBatchByQrToken: vi.fn(async () => null) } as unknown as ITraceabilityQueryPort;
    await expect(new GetPublicTraceUseCase(
      txRunner, missingQuery, { get: () => workshops }, mediaResolver(media),
    ).execute({ qrToken: 'unknown' })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });

    const availableWorkshop = { ...workshops, getWorkshopSummary: vi.fn(async () => ({
      id: '7', name: 'Xưởng', status: 'active' as const, isProfilePublic: true,
    })) };
    const publicResult = await new GetPublicTraceUseCase(
      txRunner, queries, { get: () => availableWorkshop }, mediaResolver(media),
    ).execute({ qrToken: 'secure-token' });
    expect(publicResult.workshop.profile_url).toBe('/api/v1/workshops/7');
  });
});
