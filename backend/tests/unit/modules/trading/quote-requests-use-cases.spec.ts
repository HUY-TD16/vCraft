import { describe, expect, it } from 'vitest';
import {
  QuoteRequestService,
  TradingAcceptanceService,
} from '../../../../src/modules/trading/application/services';
import { SendRequestWorkflow } from '../../../../src/workflows/send-request/send-request.workflow';
import {
  InvalidStateTransitionError,
  InvalidTradingInputError,
  NoEligibleWorkshopError,
  QuoteRequestNotFoundError,
  TradingPermissionDeniedError,
} from '../../../../src/modules/trading/domain';
import {
  ADMIN,
  ARTISAN,
  BIDDING_DEADLINE,
  BUYER,
  DELIVERY_DEADLINE,
  NOW,
  OTHER_BUYER,
  createTradingTestDeps,
  makeAllocation,
  makeInvitedDto,
  makeRecipient,
  makeRequest,
  makeRequestDetail,
  makeSummaryDto,
} from '../../../support/trading-unit-harness';

function createService(deps: ReturnType<typeof createTradingTestDeps>) {
  return new QuoteRequestService(
    deps.txRunner,
    deps.quoteRequestRepo,
    deps.recipientRepo,
    deps.allocationRepo,
    deps.readQueries,
  );
}

describe('QuoteRequestService & SendRequestWorkflow — All Request Endpoints (UC-14, UC-15, UC-17, UC-18, BR-04, BR-11..13)', () => {
  it('createDraft, updateDraft, deleteDraft & copyQuoteRequest handle Buyer lifecycle and enforce anti-IDOR 404', async () => {
    const deps = createTradingTestDeps();
    const service = createService(deps);
    const draft = makeRequest({ status: 'draft_request', version: 1 });
    deps.quoteRequestRepo.findById.mockResolvedValue(draft);
    deps.quoteRequestRepo.lockById.mockResolvedValue(draft);

    // 1. CreateDraft
    const created = await service.createDraft({
      actor: BUYER,
      draft: {
        category_id: '5',
        spec: '1000 ấm trà',
        quantity: 1000,
        unit: 'piece',
        delivery_mode: 'at_buyer_address',
      },
    });
    expect(created.status).toBe('draft_request');
    expect(deps.quoteRequestRepo.createDraft).toHaveBeenCalledTimes(1);

    // 2. UpdateDraft (owner succeeds; non-owner Buyer gets uniform 404 QuoteRequestNotFoundError)
    const updated = await service.updateDraft({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 1,
      draft: {
        spec: '2000 ấm trà men ngọc',
        quantity: 2000,
        unit: 'piece',
        delivery_mode: 'at_buyer_address',
      },
    });
    expect(updated.request.version).toBe(2);
    await expect(
      service.updateDraft({
        actor: OTHER_BUYER,
        requestId: '1001',
        expectedRequestVersion: 1,
        draft: { spec: 'IDOR' },
      }),
    ).rejects.toThrow(QuoteRequestNotFoundError);

    // 3. DeleteDraft (only owner draft_request; non-owner gets 404)
    await expect(
      service.deleteDraft({
        actor: OTHER_BUYER,
        requestId: '1001',
        expectedRequestVersion: 1,
      }),
    ).rejects.toThrow(QuoteRequestNotFoundError);
    await service.deleteDraft({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 1,
    });
    expect(deps.quoteRequestRepo.deleteDraft).toHaveBeenCalledTimes(1);

    // 4. CopyQuoteRequest clones into fresh draft_request without old status/history
    deps.quoteRequestRepo.findById.mockResolvedValueOnce(
      makeRequest({ status: 'delivered', version: 6 }),
    );
    const copied = await service.copyQuoteRequest({
      actor: BUYER,
      requestId: '1001',
    });
    expect(copied.status).toBe('draft_request');
    expect(copied.version).toBe(1);
  });

  it('updateRecipientContact & closeBidding enforce anti-IDOR 404, version increment, and state constraints (BR-11, BR-12)', async () => {
    const deps = createTradingTestDeps();
    const service = createService(deps);
    const sent = makeRequest({ status: 'sent_to_artisans', version: 2 });
    deps.quoteRequestRepo.lockById.mockResolvedValue(sent);

    const edited = await service.updateRecipientContact({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 2,
      recipientName: 'Nguyễn Văn Nhận Mới',
      recipientPhone: '0988111222',
    });
    expect(edited.request.version).toBe(3);

    await expect(
      service.updateRecipientContact({
        actor: OTHER_BUYER,
        requestId: '1001',
        expectedRequestVersion: 2,
        recipientName: 'IDOR',
        recipientPhone: '0900000000',
      }),
    ).rejects.toThrow(QuoteRequestNotFoundError);

    const closed = await service.closeBidding({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 2,
      now: NOW,
    });
    expect(closed.request.bidding_closed_at).toEqual(NOW.toISOString());

    await expect(
      service.closeBidding({
        actor: OTHER_BUYER,
        requestId: '1001',
        expectedRequestVersion: 2,
        now: NOW,
      }),
    ).rejects.toThrow(QuoteRequestNotFoundError);

    // Delivered request cannot edit contact
    deps.quoteRequestRepo.lockById.mockResolvedValueOnce(
      makeRequest({ status: 'delivered', version: 6 }),
    );
    await expect(
      service.updateRecipientContact({
        actor: BUYER,
        requestId: '1001',
        expectedRequestVersion: 6,
        recipientName: 'Late',
        recipientPhone: '0900000000',
      }),
    ).rejects.toThrow(InvalidStateTransitionError);
  });

  it('SendRequestWorkflow locks eligible workshops ascending, creates recipients, and fails when none eligible (BR-13)', async () => {
    const deps = createTradingTestDeps();
    const draft = makeRequest({
      status: 'draft_request',
      version: 1,
      bidding_deadline: BIDDING_DEADLINE,
      delivery_deadline: DELIVERY_DEADLINE,
    });
    deps.quoteRequestRepo.findById.mockResolvedValue(draft);
    deps.quoteRequestRepo.lockById.mockResolvedValue(draft);

    const tradingContract = new TradingAcceptanceService(
      deps.quoteRequestRepo,
      deps.recipientRepo,
      deps.quoteRepo,
      deps.allocationRepo,
      deps.idempotencyRepo,
      deps.workshopContract,
    );
    const sendWf = new SendRequestWorkflow(
      deps.txRunner,
      tradingContract,
      deps.catalogContract,
      deps.workshopContract,
    );
    const sent = await sendWf.execute({
      actor: BUYER,
      requestId: '1001',
      expectedRequestVersion: 1,
      now: NOW,
    });
    expect(sent.status).toBe('sent_to_artisans');
    expect(deps.workshopContract.lockAndAssertActive).toHaveBeenCalledWith(
      ['301', '302'],
      expect.anything(),
    );
    expect(deps.recipientRepo.createMany).toHaveBeenCalledTimes(1);

    // Zero eligible workshops -> NoEligibleWorkshopError
    deps.catalogContract.givenEligibleWorkshops('5');
    await expect(
      sendWf.execute({
        actor: BUYER,
        requestId: '1001',
        expectedRequestVersion: 1,
        now: NOW,
      }),
    ).rejects.toThrow(NoEligibleWorkshopError);
  });

  it('listForBuyer, listForArtisan (BR-04 contact masking) & listForAdmin enforce role isolation, status normalization, and pagination', async () => {
    const deps = createTradingTestDeps();
    const service = createService(deps);
    deps.quoteRequestRepo.findBuyerQuoteRequests.mockResolvedValue({
      items: [makeSummaryDto()],
      total: 1,
    });
    deps.quoteRequestRepo.findAdminQuoteRequests.mockResolvedValue({
      items: [makeSummaryDto()],
      total: 1,
    });
    deps.quoteRequestRepo.findArtisanQuoteRequests.mockResolvedValue({
      items: [makeInvitedDto()],
      total: 1,
    });

    const buyerRes = await service.listForBuyer({
      actor: BUYER,
      query: { page: 1, limit: 20 },
    });
    expect(buyerRes.data).toHaveLength(1);
    expect(buyerRes.pagination.total_records).toBe(1);
    await expect(
      service.listForBuyer({ actor: ARTISAN, query: {} }),
    ).rejects.toThrow(TradingPermissionDeniedError);

    const artisanRes = await service.listForArtisan({
      actor: ARTISAN,
      query: {},
    });
    expect(artisanRes.data).toHaveLength(1);
    // BR-04: unallocated Artisan list item must NOT expose Buyer contact or detailed delivery_address
    expect(artisanRes.data[0]).not.toHaveProperty('recipient_name');
    expect(artisanRes.data[0]).not.toHaveProperty('recipient_phone');
    expect(artisanRes.data[0]).not.toHaveProperty('delivery_address');

    const adminRes = await service.listForAdmin({ actor: ADMIN, query: {} });
    expect(adminRes.data).toHaveLength(1);
    await expect(
      service.listForAdmin({ actor: BUYER, query: {} }),
    ).rejects.toThrow(TradingPermissionDeniedError);
  });

  it('getById masks contact for unallocated Artisan, reveals for winning Artisan/Buyer/Admin, and blocks IDOR (BR-04, SEC-06)', async () => {
    const deps = createTradingTestDeps();
    const service = createService(deps);
    const detail = makeRequestDetail();
    deps.quoteRequestRepo.findDetailById.mockResolvedValue(detail);

    // Owner Buyer & Admin see full Buyer contact
    const buyerView = await service.getById({ actor: BUYER, id: '1001' });
    expect((buyerView as { recipient_phone?: string }).recipient_phone).toBe(
      '0901234567',
    );
    const adminView = await service.getById({ actor: ADMIN, id: '1001' });
    expect((adminView as { recipient_name?: string }).recipient_name).toBe(
      'Nguyễn Văn Mua',
    );

    // Non-owner Buyer gets 404 (SEC-06 IDOR protection)
    await expect(
      service.getById({ actor: OTHER_BUYER, id: '1001' }),
    ).rejects.toThrow(QuoteRequestNotFoundError);

    // Invited Artisan WITHOUT Allocation -> contact & delivery_address omitted (BR-04)
    const invitedView = await service.getById({ actor: ARTISAN, id: '1001' });
    expect(invitedView).not.toHaveProperty('recipient_phone');
    expect(invitedView).not.toHaveProperty('delivery_address');

    // Winning Artisan WITH Allocation -> contact unlocked (BR-04)
    deps.quoteRequestRepo.findDetailById.mockResolvedValueOnce(
      makeRequestDetail({
        entity: makeRequest({ status: 'buyer_accepted' }),
        allocations: [{ entity: makeAllocation() }],
      }),
    );
    const allocatedView = await service.getById({ actor: ARTISAN, id: '1001' });
    expect(allocatedView).toMatchObject({
      own_allocation_id: '5001',
      recipient_phone: '0901234567',
    });
  });

  it('listRecipients, getContactHistory & getStatusHistory enforce Buyer/Admin/winning-Artisan access and validate pagination bounds', async () => {
    const deps = createTradingTestDeps();
    const service = createService(deps);
    const req = makeRequest();
    deps.quoteRequestRepo.findById.mockResolvedValue(req);
    deps.recipientRepo.findRecipientsWithDetails.mockResolvedValue({
      rows: [
        {
          entity: makeRecipient(),
          workshop: { id: '301', name: 'Xưởng Gốm Minh Long', status: 'active' },
          quote: null,
        },
      ],
      totalRecords: 1,
    });
    deps.readQueries.findContactEvents.mockResolvedValue({
      rows: [
        {
          id: '1',
          old_recipient_name: 'Cũ',
          new_recipient_name: 'Mới',
          old_recipient_phone: '090',
          new_recipient_phone: '091',
          edited_by: { id: '10', display_name: 'Buyer' },
          edited_at: NOW.toISOString(),
        },
      ],
      totalRecords: 1,
    });
    deps.readQueries.findStatusEvents.mockResolvedValue({
      rows: [
        {
          id: '1',
          event_type: 'sent',
          prev_status: 'draft_request',
          new_status: 'sent_to_artisans',
          is_admin_action: false,
          performed_by: { id: '10', display_name: 'Buyer' },
          reason: null,
          evidence: null,
          created_at: NOW.toISOString(),
        },
      ],
      totalRecords: 1,
    });

    // ListRecipients: Buyer/Admin allowed, Artisan rejected (403)
    const recipients = await service.listRecipients({
      actor: BUYER,
      requestId: '1001',
    });
    expect(recipients.data).toHaveLength(1);
    await expect(
      service.listRecipients({ actor: ARTISAN, requestId: '1001' }),
    ).rejects.toThrow(TradingPermissionDeniedError);

    // GetContactHistory: Owner Buyer allowed; unallocated Artisan blocked (404)
    const contacts = await service.getContactHistory({
      actor: BUYER,
      requestId: '1001',
    });
    expect(contacts.data).toHaveLength(1);
    await expect(
      service.getContactHistory({ actor: ARTISAN, requestId: '1001' }),
    ).rejects.toThrow(QuoteRequestNotFoundError);

    // GetStatusHistory: Owner Buyer & Admin allowed; Artisan rejected (403)
    const history = await service.getStatusHistory({
      actor: ADMIN,
      requestId: '1001',
    });
    expect(history.data).toHaveLength(1);
    await expect(
      service.getStatusHistory({ actor: ARTISAN, requestId: '1001' }),
    ).rejects.toThrow(TradingPermissionDeniedError);

    // Unified resolveTradingPagination enforcement across all paginated reads
    await expect(
      service.listRecipients({
        actor: BUYER,
        requestId: '1001',
        query: { page: 0 },
      }),
    ).rejects.toThrow(InvalidTradingInputError);
    await expect(
      service.getContactHistory({
        actor: BUYER,
        requestId: '1001',
        query: { limit: 999 },
      }),
    ).rejects.toThrow(InvalidTradingInputError);
    await expect(
      service.getStatusHistory({
        actor: ADMIN,
        requestId: '1001',
        query: { page: -1 },
      }),
    ).rejects.toThrow(InvalidTradingInputError);
  });
});
