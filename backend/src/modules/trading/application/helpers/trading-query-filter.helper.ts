import {
  InvalidTradingInputError,
  type RequestStatus,
} from '../../domain';
import { resolveTradingPagination } from './trading-pagination.helper';

export const BUYER_ADMIN_STATUS_FILTERS: ReadonlySet<string> = new Set([
  'draft',
  'bidding',
  'accepted',
  'in_production',
  'delivered',
  'cancelled',
  'draft_request',
  'sent_to_artisans',
  'artisans_bidding',
  'buyer_accepted',
]);

export const ARTISAN_STATUS_FILTERS: ReadonlySet<string> = new Set([
  'bidding',
  'accepted',
  'in_production',
  'delivered',
  'cancelled',
  'draft_request',
  'sent_to_artisans',
  'artisans_bidding',
  'buyer_accepted',
]);

export const ARTISAN_RESPONSE_STATUS_FILTERS: ReadonlySet<string> = new Set([
  'pending',
  'quoted',
  'declined',
  'withdrawn',
]);

export const BUYER_ADMIN_SORT_FIELDS: ReadonlySet<string> = new Set([
  'created_at',
  'updated_at',
  'bidding_deadline',
  'delivery_deadline',
  'quantity',
  'id',
]);

export const ARTISAN_SORT_FIELDS: ReadonlySet<string> = new Set([
  'created_at',
  'bidding_deadline',
  'delivery_deadline',
  'quantity',
  'id',
]);

export interface NormalizedQuoteRequestStatusFilter {
  readonly statuses?: readonly RequestStatus[];
  readonly cancelled?: boolean;
}

const REQUEST_STATUS_ALIAS_MAP: Record<string, readonly RequestStatus[]> = {
  draft: ['draft_request'],
  draft_request: ['draft_request'],
  bidding: ['sent_to_artisans', 'artisans_bidding'],
  sent_to_artisans: ['sent_to_artisans'],
  artisans_bidding: ['artisans_bidding'],
  accepted: ['buyer_accepted'],
  buyer_accepted: ['buyer_accepted'],
  in_production: ['in_production'],
  delivered: ['delivered'],
};

export function normalizeQuoteRequestStatusFilter(
  status?: string | readonly string[],
  cancelled?: boolean,
): NormalizedQuoteRequestStatusFilter {
  if (status === 'cancelled') {
    return { cancelled: true };
  }
  if (Array.isArray(status)) {
    return {
      statuses: status as readonly RequestStatus[],
      ...(cancelled !== undefined ? { cancelled } : {}),
    };
  }
  if (typeof status === 'string') {
    const mapped = REQUEST_STATUS_ALIAS_MAP[status];
    if (mapped) {
      return {
        statuses: mapped,
        ...(cancelled !== undefined ? { cancelled } : {}),
      };
    }
  }
  return cancelled !== undefined ? { cancelled } : {};
}

export interface QuoteRequestListQueryInput {
  readonly page?: number;
  readonly limit?: number;
  readonly status?: RequestStatus | string;
  readonly cancelled?: boolean;
  readonly sort_by?: string;
  readonly order?: 'asc' | 'desc';
  readonly search?: string;
}

export interface ResolvedQuoteRequestListParams {
  readonly page: number;
  readonly limit: number;
  readonly sortBy: string;
  readonly order: 'asc' | 'desc';
  readonly status?: RequestStatus | string;
  readonly cancelled?: boolean;
  readonly search?: string;
}

export function resolveQuoteRequestListParams(
  query: QuoteRequestListQueryInput,
  options: {
    readonly allowedSortFields: ReadonlySet<string>;
    readonly allowedStatusFilters: ReadonlySet<string>;
  },
): ResolvedQuoteRequestListParams {
  const { page, limit } = resolveTradingPagination({ query });

  const sortBy = query.sort_by ?? 'created_at';
  if (!options.allowedSortFields.has(sortBy)) {
    throw new InvalidTradingInputError(
      `Invalid sort field: ${sortBy}. Allowed fields: ${Array.from(options.allowedSortFields).join(', ')}.`,
      { field: 'sort_by' },
    );
  }

  const order = query.order ?? 'desc';
  if (order !== 'asc' && order !== 'desc') {
    throw new InvalidTradingInputError(
      `Invalid sort order: ${order}. Must be 'asc' or 'desc'.`,
      { field: 'order' },
    );
  }

  if (
    query.status !== undefined &&
    !options.allowedStatusFilters.has(query.status)
  ) {
    throw new InvalidTradingInputError(
      `Invalid status filter: ${query.status}. Allowed values: ${Array.from(options.allowedStatusFilters).join(', ')}.`,
      { field: 'status' },
    );
  }

  let search: string | undefined;
  if (query.search !== undefined) {
    const trimmed = query.search.trim();
    if (trimmed.length > 100) {
      throw new InvalidTradingInputError(
        'Search keyword must not exceed 100 characters.',
        { field: 'search' },
      );
    }
    search = trimmed.length > 0 ? trimmed : undefined;
  }

  return {
    page,
    limit,
    sortBy,
    order,
    status: query.status,
    cancelled: query.cancelled,
    search,
  };
}
