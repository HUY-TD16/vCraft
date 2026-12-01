import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import { PAGINATION } from '../../../../../common/application/types/pagination';
import type { Prisma } from '../../../../../generated/prisma/client';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type {
  FindAllocationBatchesInput,
  FindAllocationBatchesResult,
  FindAllocationLogEventsInput,
  FindAllocationLogEventsResult,
  FindContactEventsInput,
  FindContactEventsResult,
  FindRecipientResponseEventsInput,
  FindRecipientResponseEventsResult,
  FindStatusLogEventsInput,
  FindStatusLogEventsResult,
  ITradingReadQueries,
} from '../../../application/ports/queries/trading-read.queries.port';
import { AllocationBatchMapper } from '../mappers/allocation-batch.mapper';
import { AllocationLogMapper } from '../mappers/allocation-log.mapper';
import { ContactEditHistoryMapper } from '../mappers/contact-edit-history.mapper';
import { RecipientResponseHistoryMapper } from '../mappers/recipient-response-history.mapper';
import { idToBigInt } from '../mappers/shared-persistence.mapper';
import { StatusLogMapper } from '../mappers/status-log.mapper';

function resolveBoundedPagination(input: {
  readonly page?: number;
  readonly limit?: number;
}): { readonly page: number; readonly limit: number; readonly skip: number } {
  const page =
    input.page && Number.isSafeInteger(input.page) && input.page > 0
      ? input.page
      : PAGINATION.defaultPage;
  const limit =
    input.limit && Number.isSafeInteger(input.limit) && input.limit > 0
      ? Math.min(input.limit, PAGINATION.maxLimit)
      : PAGINATION.defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

@Injectable()
export class PrismaTradingReadQueries implements ITradingReadQueries {
  constructor(
    @Inject(PrismaTransactionRunner)
    private readonly txRunner: PrismaTransactionRunner,
  ) {}

  private withClient<T>(
    tx: TransactionContext | undefined,
    work: (client: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (tx) {
      return work(this.txRunner.getClient(tx));
    }
    return this.txRunner.run((innerTx) => work(this.txRunner.getClient(innerTx)));
  }

  async findStatusEvents(
    input: FindStatusLogEventsInput,
    tx?: TransactionContext,
  ): Promise<FindStatusLogEventsResult> {
    return this.withClient(tx, async (client) => {
      const requestIdBigInt = idToBigInt(
        input.requestId,
        'status_log.request_id',
      );
      const { skip, limit } = resolveBoundedPagination(input);
      const where = { request_id: requestIdBigInt };

      const [totalRecords, rows] = await Promise.all([
        client.statusLog.count({ where }),
        client.statusLog.findMany({
          where,
          include: {
            performedBy: {
              select: {
                id: true,
                display_name: true,
              },
            },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip,
          take: limit,
        }),
      ]);

      return {
        rows: rows.map((row) => StatusLogMapper.fromPrismaWithActorToDto(row)),
        totalRecords,
      };
    });
  }

  async findContactEvents(
    input: FindContactEventsInput,
    tx?: TransactionContext,
  ): Promise<FindContactEventsResult> {
    return this.withClient(tx, async (client) => {
      const requestIdBigInt = idToBigInt(
        input.requestId,
        'contact_edit_history.request_id',
      );
      const { skip, limit } = resolveBoundedPagination(input);
      const where = { request_id: requestIdBigInt };

      const [totalRecords, rows] = await Promise.all([
        client.contactEditHistory.count({ where }),
        client.contactEditHistory.findMany({
          where,
          include: {
            editedBy: {
              select: {
                id: true,
                display_name: true,
              },
            },
          },
          orderBy: [{ edited_at: 'asc' }, { id: 'asc' }],
          skip,
          take: limit,
        }),
      ]);

      return {
        rows: rows.map((row) =>
          ContactEditHistoryMapper.fromPrismaWithActorToDto(row),
        ),
        totalRecords,
      };
    });
  }

  async findRecipientResponseEvents(
    input: FindRecipientResponseEventsInput,
    tx?: TransactionContext,
  ): Promise<FindRecipientResponseEventsResult> {
    return this.withClient(tx, async (client) => {
      const recipientIdBigInt = idToBigInt(
        input.recipientId,
        'recipient_response_history.recipient_id',
      );
      const { skip, limit } = resolveBoundedPagination(input);
      const where = { recipient_id: recipientIdBigInt };

      const [totalRecords, rows] = await Promise.all([
        client.recipientResponseHistory.count({ where }),
        client.recipientResponseHistory.findMany({
          where,
          include: {
            performedBy: {
              select: {
                id: true,
                display_name: true,
              },
            },
          },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          skip,
          take: limit,
        }),
      ]);

      return {
        rows: rows.map((row) =>
          RecipientResponseHistoryMapper.fromPrismaWithActorToDto(row),
        ),
        totalRecords,
      };
    });
  }

  async findAllocationEvents(
    input: FindAllocationLogEventsInput,
    tx?: TransactionContext,
  ): Promise<FindAllocationLogEventsResult> {
    return this.withClient(tx, async (client) => {
      const allocationIdBigInt = idToBigInt(
        input.allocationId,
        'allocation_log.allocation_id',
      );
      const { skip, limit } = resolveBoundedPagination(input);
      const where = { allocation_id: allocationIdBigInt };

      const [totalRecords, rows] = await Promise.all([
        client.allocationLog.count({ where }),
        client.allocationLog.findMany({
          where,
          include: {
            performedBy: {
              select: {
                id: true,
                display_name: true,
              },
            },
          },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          skip,
          take: limit,
        }),
      ]);

      return {
        rows: rows.map((row) =>
          AllocationLogMapper.fromPrismaWithActorToDto(row),
        ),
        totalRecords,
      };
    });
  }

  async findAllocationBatches(
    input: FindAllocationBatchesInput,
    tx?: TransactionContext,
  ): Promise<FindAllocationBatchesResult> {
    return this.withClient(tx, async (client) => {
      const allocationIdBigInt = idToBigInt(
        input.allocationId,
        'allocation_batch.allocation_id',
      );
      const { skip, limit } = resolveBoundedPagination(input);
      const where = { allocation_id: allocationIdBigInt };

      const [totalRecords, rows] = await Promise.all([
        client.allocationBatch.count({ where }),
        client.allocationBatch.findMany({
          where,
          include: {
            batch: {
              select: {
                id: true,
                name: true,
                status: true,
                qr_token: true,
              },
            },
          },
          orderBy: [{ linked_at: 'asc' }, { id: 'asc' }],
          skip,
          take: limit,
        }),
      ]);

      return {
        rows: rows.map((row) =>
          AllocationBatchMapper.fromPrismaWithBatchToDto(row),
        ),
        totalRecords,
      };
    });
  }
}
