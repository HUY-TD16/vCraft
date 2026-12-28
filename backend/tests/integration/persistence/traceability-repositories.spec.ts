import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TransactionContext, TransactionRunner } from '../../../src/common/application/ports/transaction-runner';
import type { TrustedActor } from '../../../src/common/application/types/contract-types';
import type { PrismaService } from '../../../src/infrastructure/database/prisma/prisma.service';
import type { PrismaTransactionRunner } from '../../../src/infrastructure/database/transactions/prisma-transaction-runner';
import { Batch } from '../../../src/modules/traceability/domain/entities/batch.entity';
import { JournalEditHistory } from '../../../src/modules/traceability/domain/entities/journal-edit-history.entity';
import { JournalEntry } from '../../../src/modules/traceability/domain/entities/journal-entry.entity';

const testUrl = process.env.VCRAFT_TEST_DATABASE_URL;
const NOW = new Date('2026-11-30T10:00:00.000Z');

describe.skipIf(!testUrl)('Traceability persistence adapters on PostgreSQL', () => {
  let db: PrismaService;
  let pg: PrismaTransactionRunner;
  let runner: TransactionRunner;
  let batches: import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-batch.repository').PrismaBatchRepository;
  let entries: import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-journal-entry.repository').PrismaJournalEntryRepository;
  let histories: import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-journal-edit-history.repository').PrismaJournalEditHistoryRepository;
  let queries: import('../../../src/modules/traceability/adapters/persistence/queries/traceability-query.adapter').PrismaTraceabilityQueryAdapter;
  let contract: import('../../../src/modules/traceability/adapters/persistence/queries/traceability-contract.adapter').PrismaTraceabilityContractAdapter;

  const created = {
    accounts: [] as bigint[],
    workshops: [] as bigint[],
    batches: [] as bigint[],
    entries: [] as bigint[],
    histories: [] as bigint[],
    quotas: [] as bigint[],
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

  async function newAccount(role: 'artisan' | 'admin') {
    const row = await db.account.create({
      // The schema permits only canonical lowercase letters, digits, dots, and underscores.
      data: { username: randomUUID().replaceAll('-', '').slice(0, 30), password_hash: 'test-hash', role },
    });
    created.accounts.push(row.id);
    return row;
  }

  async function newWorkshop() {
    const owner = await newAccount('artisan');
    const row = await db.workshop.create({ data: { account_id: owner.id, name: `Workshop ${randomUUID().slice(0, 8)}` } });
    created.workshops.push(row.id);
    const quota = await db.storageQuota.create({ data: { workshop_id: row.id, limit_bytes: 1_000_000n } });
    created.quotas.push(quota.id);
    return { owner, workshop: row, quota };
  }

  async function newBatch(workshopId: bigint, name = 'Batch test') {
    const batch = Batch.reconstitute({
      id: '9223372036854775807', workshop_id: workshopId.toString(), name, qr_token: randomUUID().replaceAll('-', ''),
      status: 'draft', published_at: null, created_at: NOW, updated_at: NOW,
    });
    const saved = await runner.run(tx => batches.createDraft(batch, tx));
    created.batches.push(BigInt(saved.id));
    return saved;
  }

  async function addImage(input: { accountId: bigint; quotaId: bigint; entryId: bigint; attached: boolean }) {
    const reservation = await db.uploadReservation.create({
      data: {
        quota_id: input.quotaId,
        uploaded_by: input.accountId,
        context_type: 'journal_entry',
        context_id: input.entryId,
        budget_bytes: 16_000_000n,
        actual_bytes: 128n,
        status: 'committed',
        storage_prefix: `traceability/${randomUUID()}`,
        expires_at: new Date(Date.now() + 60_000),
      },
    });
    created.reservations.push(reservation.id);
    const key = randomUUID();
    const image = await db.image.create({
      data: {
        uploaded_by: input.accountId,
        context_type: 'journal_entry',
        context_id: input.entryId,
        thumbnail_key: `${key}/thumbnail.webp`,
        display_key: `${key}/display.webp`,
        original_size_bytes: 64,
        thumbnail_size_bytes: 32n,
        display_size_bytes: 64n,
        quota_id: input.quotaId,
        reservation_id: reservation.id,
        width: 1,
        height: 1,
        storage_state: 'ready',
        is_attached: input.attached,
      },
    });
    created.images.push(image.id);
    return image;
  }

  function actor(accountId: bigint, workshopId: bigint, role: 'artisan' | 'admin' = 'artisan'): TrustedActor {
    return { accountId: accountId.toString(), role, workshopId: role === 'artisan' ? workshopId.toString() : null, authVersion: 1, sessionId: 'trace-test' };
  }

  beforeAll(async () => {
    const { PrismaService } = await import('../../../src/infrastructure/database/prisma/prisma.service');
    const { PrismaTransactionRunner } = await import('../../../src/infrastructure/database/transactions/prisma-transaction-runner');
    const batchRepo = await import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-batch.repository');
    const entryRepo = await import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-journal-entry.repository');
    const historyRepo = await import('../../../src/modules/traceability/adapters/persistence/repositories/prisma-journal-edit-history.repository');
    const queryAdapter = await import('../../../src/modules/traceability/adapters/persistence/queries/traceability-query.adapter');
    const contractAdapter = await import('../../../src/modules/traceability/adapters/persistence/queries/traceability-contract.adapter');
    const url = new URL(testUrl!);
    const schema = url.searchParams.get('schema');
    if (!schema) throw new Error('VCRAFT_TEST_DATABASE_URL must set a dedicated schema query parameter.');
    db = new PrismaService({ DATABASE_URL: url.toString() });
    pg = new PrismaTransactionRunner(db);
    runner = new SchemaScopedRunner(pg, schema);
    batches = new batchRepo.PrismaBatchRepository(pg);
    entries = new entryRepo.PrismaJournalEntryRepository(pg);
    histories = new historyRepo.PrismaJournalEditHistoryRepository(pg);
    queries = new queryAdapter.PrismaTraceabilityQueryAdapter(pg);
    contract = new contractAdapter.PrismaTraceabilityContractAdapter(pg);
  });

  afterAll(async () => {
    if (!db) return;
    if (created.histories.length) {
      await db.journalHistoryImage.deleteMany({ where: { history_id: { in: created.histories } } });
    }
    await db.journalEditHistory.deleteMany({ where: { id: { in: created.histories } } });
    await db.journalEntry.deleteMany({ where: { id: { in: created.entries } } });
    await db.batch.deleteMany({ where: { id: { in: created.batches } } });
    await db.image.deleteMany({ where: { id: { in: created.images } } });
    await db.uploadReservation.deleteMany({ where: { id: { in: created.reservations } } });
    await db.storageQuota.deleteMany({ where: { id: { in: created.quotas } } });
    await db.workshop.deleteMany({ where: { id: { in: created.workshops } } });
    await db.account.deleteMany({ where: { id: { in: created.accounts } } });
    await db.$disconnect();
  });

  it('persists a generated draft, locks before update, and scopes Artisan reads to their workshop', async () => {
    const { owner, workshop } = await newWorkshop();
    const batch = await newBatch(workshop.id, 'Draft A');
    const renamed = await runner.run(async tx => {
      const locked = await batches.lockById(batch.id, tx);
      expect(locked?.name).toBe('Draft A');
      return batches.update(locked!.rename('Draft renamed', new Date('2026-12-01T10:00:00.000Z')), tx);
    });
    expect(renamed.id).toMatch(/^[1-9]\d*$/);
    expect(renamed.id).not.toBe('9223372036854775807');
    expect(renamed.name).toBe('Draft renamed');
    expect((await runner.run(tx => queries.findArtisanBatches({ workshopId: workshop.id.toString(), page: 1, limit: 10 }, tx))).data).toEqual([renamed]);
    expect(await runner.run(tx => batches.lockById('9223372036854775807', tx))).toBeNull();
    expect(owner.role).toBe('artisan');
  });

  it('returns stable admin pagination and applies workshop/status filters before counting', async () => {
    const first = await newWorkshop();
    const second = await newWorkshop();
    await newBatch(first.workshop.id, 'Batch one');
    await newBatch(first.workshop.id, 'Batch two');
    await newBatch(second.workshop.id, 'Batch other');
    const page = await runner.run(tx => queries.findAdminBatches({ workshopId: first.workshop.id.toString(), status: 'draft', search: 'batch', page: 1, limit: 1 }, tx));
    expect(page.data).toHaveLength(1);
    expect(page.pagination).toMatchObject({ page: 1, limit: 1, total_records: 2, total_pages: 2 });
    expect(page.data[0].workshop.id).toBe(first.workshop.id.toString());
  });

  it('enforces batch ownership/publication and returns owned batches in ID order', async () => {
    const first = await newWorkshop();
    const other = await newWorkshop();
    const batchA = await newBatch(first.workshop.id, 'Owned A');
    const batchB = await newBatch(first.workshop.id, 'Owned B');
    await expect(runner.run(tx => contract.assertBatch({ batchId: batchA.id, workshopId: other.workshop.id.toString(), requirePublished: false }, tx)))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    await expect(runner.run(tx => contract.assertBatch({ batchId: batchA.id, workshopId: first.workshop.id.toString(), requirePublished: true }, tx)))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    const published = await runner.run(async tx => {
      const locked = await batches.lockById(batchA.id, tx);
      return batches.update(locked!.publish({ validJournalEntryCount: 1, now: NOW }), tx);
    });
    expect(await runner.run(tx => contract.assertBatch({ batchId: published.id, workshopId: first.workshop.id.toString(), requirePublished: true }, tx)))
      .toEqual({ id: published.id, workshopId: first.workshop.id.toString(), status: 'published' });
    expect((await runner.run(tx => queries.findPublishedBatchByQrToken(published.qr_token, tx)))?.id).toBe(published.id);
    const owned = await runner.run(tx => contract.assertOwnedBatches({ batchIds: [batchB.id, batchA.id], workshopId: first.workshop.id.toString() }, tx));
    expect(owned.map(item => item.id)).toEqual([batchA.id, batchB.id].sort((a, b) => BigInt(a) < BigInt(b) ? -1 : 1));
    await expect(runner.run(tx => contract.assertOwnedBatches({ batchIds: [batchA.id], workshopId: other.workshop.id.toString() }, tx)))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('reads journal entries in performed-time order with images and protects retained history images', async () => {
    const { owner, workshop, quota } = await newWorkshop();
    const admin = await newAccount('admin');
    const other = await newWorkshop();
    const batch = await newBatch(workshop.id, 'Journal batch');
    const published = await runner.run(async tx => {
      const locked = await batches.lockById(batch.id, tx);
      return batches.update(locked!.publish({ validJournalEntryCount: 1, now: NOW }), tx);
    });

    const later = await runner.run(tx => entries.create(JournalEntry.reconstitute({
      id: '1', batch_id: published.id, performed_by: owner.id.toString(), stage: 'Later',
      performed_at: new Date('2026-11-30T12:00:00.000Z'), notes: null, image_ids: ['1'], created_at: NOW, updated_at: NOW,
    }), tx));
    created.entries.push(BigInt(later.id));
    const laterImage = await addImage({ accountId: owner.id, quotaId: quota.id, entryId: BigInt(later.id), attached: true });

    const earlier = await runner.run(tx => entries.create(JournalEntry.reconstitute({
      id: '1', batch_id: published.id, performed_by: owner.id.toString(), stage: 'Earlier',
      performed_at: new Date('2026-11-30T11:00:00.000Z'), notes: 'First', image_ids: ['1'], created_at: NOW, updated_at: NOW,
    }), tx));
    created.entries.push(BigInt(earlier.id));
    const earlierImage = await addImage({ accountId: owner.id, quotaId: quota.id, entryId: BigInt(earlier.id), attached: true });

    const page = await runner.run(tx => queries.findJournalEntries({ batchId: published.id, page: 1, limit: 1 }, tx));
    expect(page.data.map(item => item.id)).toEqual([earlier.id]);
    expect(page.data[0].image_ids).toEqual([earlierImage.id.toString()]);
    expect(page.pagination.total_records).toBe(2);

    const history = await runner.run(tx => histories.create(JournalEditHistory.reconstitute({
      journal_entry_id: earlier.id, edited_by: owner.id.toString(), prev_stage: 'Earlier',
      prev_performed_at: earlier.performed_at, prev_notes: 'First', edited_at: new Date('2026-12-01T10:00:00.000Z'),
      image_ids: [earlierImage.id.toString()],
    }), tx));
    created.histories.push(BigInt(history.id!));
    await db.journalHistoryImage.create({ data: { history_id: BigInt(history.id!), image_id: earlierImage.id, position: 0 } });
    await db.image.update({ where: { id: earlierImage.id }, data: { is_attached: false, unreferenced_at: NOW } });
    await db.workshop.update({ where: { id: workshop.id }, data: { status: 'suspended' } });

    const historyPage = await runner.run(tx => queries.findJournalHistory({ entryId: earlier.id, page: 1, limit: 10 }, tx));
    expect(historyPage.data).toHaveLength(1);
    expect(historyPage.data[0].history.id).toBe(history.id);
    expect(historyPage.data[0].history.image_ids).toEqual([earlierImage.id.toString()]);
    expect(await runner.run(tx => queries.findJournalHistoryById(earlier.id, history.id!, tx))).toMatchObject({
      history: { id: history.id, journal_entry_id: earlier.id },
      editor: { id: owner.id.toString() },
    });

    expect(await runner.run(tx => contract.canManageJournalImageTarget({ entryId: later.id, workshopId: workshop.id.toString() }, tx))).toBe(true);
    expect(await runner.run(tx => contract.canManageJournalImageTarget({ entryId: later.id, workshopId: other.workshop.id.toString() }, tx))).toBe(false);
    expect(await runner.run(tx => contract.getJournalImageAccess({ entryId: later.id, imageId: laterImage.id.toString(), historyId: null, actorOrNull: null }, tx)))
      .toEqual({ canRead: true });
    expect(await runner.run(tx => contract.getJournalImageAccess({ entryId: earlier.id, imageId: earlierImage.id.toString(), historyId: null, actorOrNull: null }, tx)))
      .toEqual({ canRead: false });
    expect(await runner.run(tx => contract.getJournalImageAccess({ entryId: earlier.id, imageId: earlierImage.id.toString(), historyId: history.id!, actorOrNull: actor(owner.id, workshop.id) }, tx)))
      .toEqual({ canRead: true });
    expect(await runner.run(tx => contract.getJournalImageAccess({ entryId: earlier.id, imageId: earlierImage.id.toString(), historyId: history.id!, actorOrNull: actor(other.owner.id, other.workshop.id) }, tx)))
      .toEqual({ canRead: false });
    expect(await runner.run(tx => contract.getJournalImageAccess({ entryId: earlier.id, imageId: earlierImage.id.toString(), historyId: history.id!, actorOrNull: actor(admin.id, workshop.id, 'admin') }, tx)))
      .toEqual({ canRead: true });
  });

  it('serializes concurrent locks on the same Batch row in PostgreSQL', async () => {
    const { workshop } = await newWorkshop();
    const batch = await newBatch(workshop.id, 'Lock ordering');
    const events: string[] = [];
    let markFirstLocked!: () => void;
    let markSecondWaiting!: () => void;
    let releaseFirst!: () => void;
    const firstLocked = new Promise<void>(resolve => { markFirstLocked = resolve; });
    const secondWaiting = new Promise<void>(resolve => { markSecondWaiting = resolve; });
    const holdFirst = new Promise<void>(resolve => { releaseFirst = resolve; });
    const first = runner.run(async tx => {
      await batches.lockById(batch.id, tx);
      events.push('first locked');
      markFirstLocked();
      await holdFirst;
      events.push('first released');
    });
    await firstLocked;
    const second = runner.run(async tx => {
      events.push('second waiting');
      markSecondWaiting();
      await batches.lockById(batch.id, tx);
      events.push('second locked');
    });
    await secondWaiting;
    await sleep(100);
    expect(events).toEqual(['first locked', 'second waiting']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(['first locked', 'second waiting', 'first released', 'second locked']);
  });
});
