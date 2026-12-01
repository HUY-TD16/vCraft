import { describe, expect, it } from 'vitest';
import {
  FulfillmentService,
  QuoteRequestService,
  TradingAcceptanceService,
} from '../../../../src/modules/trading/application/services';
import { LinkBatchesWorkflow } from '../../../../src/workflows/link-batches';
import {
  AllocationNotFoundError,
  InvalidStateTransitionError,
  InvalidTradingInputError,
  TradingPermissionDeniedError,
} from '../../../../src/modules/trading/domain';
import {
  ADMIN,
  ARTISAN,
  BUYER,
  NOW,
  OTHER_ARTISAN,
  createTradingTestDeps,
  makeAllocation,
  makeAllocationDetailRecord,
  makeAllocationDto,
  makeRequest,
} from '../../../support/trading-unit-harness';

function createFulfillment(deps: ReturnType<typeof createTradingTestDeps>) {
  return new FulfillmentService(
    deps.txRunner,
    deps.quoteRequestRepo,
    deps.allocationRepo,
    deps.readQueries,
    deps.workshopContract,
  );
}

function createQuoteRequests(deps: ReturnType<typeof createTradingTestDeps>) {
  return new QuoteRequestService(
    deps.txRunner,
    deps.quoteRequestRepo,
    deps.recipientRepo,
    deps.allocationRepo,
    deps.readQueries,
  );
}

describe('FulfillmentService & Cancellation — All 13 Fulfillment & Exception Endpoints (UC-23..27, BR-04, BR-21..26)', () => {
  it('Allocation read methods (listRequestAllocations, listArtisanAllocations, getAllocationById, getAllocationHistory, getAllocationBatches) enforce RBAC & BR-04', async () => {
    const deps = createTradingTestDeps();
    const fulfillment = createFulfillment(deps);
    const allocDto = makeAllocationDto();
    deps.quoteRequestRepo.findById.mockResolvedValue(
      makeRequest({ status: 'in_production', version: 5 }),
    );
    deps.allocationRepo.findAllocationsWithDetails.mockResolvedValue({
      rows: [allocDto],
      totalRecords: 1,
    });
    deps.allocationRepo.findArtisanAllocations.mockResolvedValue({
      rows: [allocDto],
      totalRecords: 1,
    });
    deps.allocationRepo.findDetailById.mockResolvedValue(
      makeAllocationDetailRecord(),
    );
    deps.allocationRepo.findById.mockResolvedValue(
      makeAllocation({ status: 'in_production', version: 2 }),
    );
    deps.readQueries.findAllocationEvents.mockResolvedValue({
      rows: [
        {
          id: '1',
          event_type: 'started',
          prev_status: 'not_started',
          new_status: 'in_production',
          is_admin_action: false,
          performed_by: { id: '20', display_name: 'Artisan' },
          reason: null,
          evidence: null,
          actual_handover_at: null,
          created_at: NOW.toISOString(),
        },
      ],
      totalRecords: 1,
    });
    deps.readQueries.findAllocationBatches.mockResolvedValue({
      rows: [
        {
          batch_id: '901',
          batch_name: 'Lô 901',
          batch_status: 'published',
          linked_quantity: 5000,
          trace_url: '/api/v1/trace/901',
          linked_at: NOW.toISOString(),
        },
      ],
      totalRecords: 1,
    });

    // 1. listRequestAllocations (Buyer/Admin/owning Artisan)
    expect(
      (
        await fulfillment.listRequestAllocations({
          actor: BUYER,
          requestId: '1001',
        })
      ).data,
    ).toHaveLength(1);

    // 2. listArtisanAllocations (Artisan only)
    expect(
      (await fulfillment.listArtisanAllocations({ actor: ARTISAN })).data,
    ).toHaveLength(1);
    await expect(
      fulfillment.listArtisanAllocations({ actor: BUYER }),
    ).rejects.toThrow(TradingPermissionDeniedError);

    // 3. getAllocationById unlocks Buyer contact for winning Artisan & blocks non-owning Artisan (404)
    const detail = await fulfillment.getAllocationById({
      actor: ARTISAN,
      id: '5001',
    });
    expect(detail).toMatchObject({
      recipient_name: 'Nguyễn Văn Mua',
      recipient_phone: '0901234567',
    });
    await expect(
      fulfillment.getAllocationById({ actor: OTHER_ARTISAN, id: '5001' }),
    ).rejects.toThrow(AllocationNotFoundError);

    // 4 & 5. getAllocationHistory & getAllocationBatches
    expect(
      (await fulfillment.getAllocationHistory({ actor: ARTISAN, id: '5001' }))
        .data,
    ).toHaveLength(1);
    expect(
      (await fulfillment.getAllocationBatches({ actor: BUYER, id: '5001' }))
        .data,
    ).toHaveLength(1);
  });

  it('startProduction, LinkBatchesWorkflow, handoverByArtisan & confirmDeliveryByBuyer progress full fulfillment lifecycle (BR-24, BR-25)', async () => {
    const deps = createTradingTestDeps();
    const fulfillment = createFulfillment(deps);

    // 1. startProduction: first start transitions QuoteRequest buyer_accepted -> in_production
    const acceptedReq = makeRequest({ status: 'buyer_accepted', version: 4 });
    const notStartedAlloc = makeAllocation({
      status: 'not_started',
      version: 1,
    });
    deps.quoteRequestRepo.lockById.mockResolvedValue(acceptedReq);
    deps.allocationRepo.lockById.mockResolvedValue(notStartedAlloc);
    deps.allocationRepo.findById.mockResolvedValue(notStartedAlloc);
    const started = await fulfillment.startProduction({
      actor: ARTISAN,
      allocationId: '5001',
      expectedAllocationVersion: 1,
      now: NOW,
    });
    expect(started.allocation.status).toBe('in_production');
    expect(deps.quoteRequestRepo.update).toHaveBeenCalledTimes(1);

    // 2. LinkBatchesWorkflow: verifies owned batches & clears traceability warning
    const inProdReq = makeRequest({ status: 'in_production', version: 5 });
    const inProdAlloc = makeAllocation({
      status: 'in_production',
      version: 2,
      started_at: NOW,
      started_by: '20',
    });
    deps.quoteRequestRepo.lockById.mockResolvedValue(inProdReq);
    deps.allocationRepo.lockById.mockResolvedValue(inProdAlloc);
    deps.allocationRepo.findById.mockResolvedValue(inProdAlloc);
    const tradingContract = new TradingAcceptanceService(
      deps.quoteRequestRepo,
      deps.recipientRepo,
      deps.quoteRepo,
      deps.allocationRepo,
      deps.idempotencyRepo,
      deps.workshopContract,
    );
    const linked = await new LinkBatchesWorkflow(
      deps.txRunner,
      tradingContract,
      deps.traceabilityContract,
    ).execute({
      actor: ARTISAN,
      allocationId: '5001',
      expectedAllocationVersion: 2,
      links: [{ batch_id: '901', linked_quantity: 5000 }],
      now: NOW,
    });
    expect(linked.allocation.version).toBe(3);
    expect(linked.allocation.traceability_warning).toBeNull();

    // 3. handoverByArtisan: in_production -> handed_over
    const handed = await fulfillment.handoverByArtisan({
      actor: ARTISAN,
      allocationId: '5001',
      expectedAllocationVersion: 2,
      deliveryNote: 'Bàn giao đủ 5000 chiếc',
      now: NOW,
    });
    expect(handed.allocation.status).toBe('handed_over');

    // 4. confirmDeliveryByBuyer: all allocations handed_over -> QuoteRequest delivered (BR-25)
    const handedAlloc = makeAllocation({
      status: 'handed_over',
      version: 3,
      started_at: NOW,
      handed_over_at: NOW,
    });
    deps.allocationRepo.lockByRequestId.mockResolvedValueOnce([handedAlloc]);
    const confirmed = await fulfillment.confirmDeliveryByBuyer({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 5,
      now: NOW,
    });
    expect(confirmed.request.status).toBe('delivered');

    // confirmDeliveryByBuyer blocked if any allocation is still in_production (BR-25)
    deps.allocationRepo.lockByRequestId.mockResolvedValueOnce([inProdAlloc]);
    await expect(
      fulfillment.confirmDeliveryByBuyer({
        actor: BUYER,
        requestId: '1001',
        expectedRequestVersion: 5,
        now: NOW,
      }),
    ).rejects.toThrow(InvalidStateTransitionError);
  });

  it('Buyer Cancel, Admin Cancel, Admin Handover & Admin ConfirmDelivery enforce BR-21, BR-22, BR-24, BR-25', async () => {
    const deps = createTradingTestDeps();
    const quoteRequests = createQuoteRequests(deps);
    const fulfillment = createFulfillment(deps);

    // 1. cancelByBuyer: allowed pre-accept, blocked post-accept (BR-21)
    deps.quoteRequestRepo.lockById.mockResolvedValueOnce(
      makeRequest({ status: 'artisans_bidding', version: 3 }),
    );
    const buyerCancelled = await quoteRequests.cancelByBuyer({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 3,
      cancelReason: 'Không còn nhu cầu',
      now: NOW,
    });
    expect(buyerCancelled.request.cancelled_at).toBe(NOW.toISOString());

    deps.quoteRequestRepo.lockById.mockResolvedValueOnce(
      makeRequest({ status: 'buyer_accepted', version: 4 }),
    );
    await expect(
      quoteRequests.cancelByBuyer({
        actor: BUYER,
        requestId: '1001',
        expectedRequestVersion: 4,
        now: NOW,
      }),
    ).rejects.toThrow(InvalidStateTransitionError);

    // 2. cancelByAdmin: allowed post-accept & requires reason + goodsHandlingNote (BR-21/BR-22)
    deps.quoteRequestRepo.lockById.mockResolvedValue(
      makeRequest({ status: 'in_production', version: 5 }),
    );
    const adminCancelled = await quoteRequests.cancelByAdmin({
      actor: ADMIN,
      requestId: '1001',
      expectedRequestVersion: 5,
      cancelReason: 'Thiên tai ngập xưởng',
      goodsHandlingNote: 'Hai bên tự đối soát phần đã giao',
      now: NOW,
    });
    expect(adminCancelled.request.cancelled_at).toBe(NOW.toISOString());
    await expect(
      quoteRequests.cancelByAdmin({
        actor: ADMIN,
        requestId: '1001',
        expectedRequestVersion: 5,
        cancelReason: '',
        goodsHandlingNote: 'note',
        now: NOW,
      }),
    ).rejects.toThrow(InvalidTradingInputError);

    // 3. handoverByAdmin: only in_production, requires reason/evidence/non-future time (BR-24)
    const inProdAlloc = makeAllocation({
      status: 'in_production',
      version: 2,
      started_at: NOW,
      started_by: '20',
    });
    deps.allocationRepo.findById.mockResolvedValue(inProdAlloc);
    deps.allocationRepo.lockById.mockResolvedValue(inProdAlloc);
    const adminHanded = await fulfillment.handoverByAdmin({
      actor: ADMIN,
      allocationId: '5001',
      expectedAllocationVersion: 2,
      reason: 'Hộ không thể đăng nhập',
      evidence: 'Biên bản ký nhận số 01',
      actualHandoverAt: NOW,
      now: NOW,
    });
    expect(adminHanded.allocation.status).toBe('handed_over');
    expect(adminHanded.allocation.admin_handed_over).toBe(true);

    // Rejects non-offset timestamp strings consistently via parseTradingInstant
    await expect(
      fulfillment.handoverByAdmin({
        actor: ADMIN,
        allocationId: '5001',
        expectedAllocationVersion: 2,
        reason: 'Lý do',
        evidence: 'Bằng chứng',
        actualHandoverAt: '2026-11-15T10:00:00',
        now: NOW,
      }),
    ).rejects.toThrow(InvalidTradingInputError);

    // 4. confirmDeliveryByAdmin: requires all allocations handed_over + reason + evidence (BR-25)
    deps.allocationRepo.lockByRequestId.mockResolvedValue([
      makeAllocation({
        status: 'handed_over',
        version: 3,
        started_at: NOW,
        handed_over_at: NOW,
      }),
    ]);
    const adminConfirmed = await fulfillment.confirmDeliveryByAdmin({
      actor: ADMIN,
      requestId: '1001',
      expectedRequestVersion: 5,
      reason: 'Xác minh đã giao đủ',
      evidence: 'Phiếu giao nhận có chữ ký Buyer',
      now: NOW,
    });
    expect(adminConfirmed.request.status).toBe('delivered');
    await expect(
      fulfillment.confirmDeliveryByAdmin({
        actor: ADMIN,
        requestId: '1001',
        expectedRequestVersion: 5,
        reason: 'Thiếu căn cứ',
        evidence: '',
        now: NOW,
      }),
    ).rejects.toThrow(InvalidTradingInputError);
  });
});
