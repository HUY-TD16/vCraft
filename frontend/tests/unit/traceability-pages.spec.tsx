import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import {
  AuthContext,
  type AuthContextValue,
  type AuthUser,
} from '../../src/app/providers/AuthProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { traceabilityQueryKeys } from '../../src/features/traceability/api/queryKeys';
import { buildArtisanBatchesQuery } from '../../src/features/traceability/api/traceability.api';
import { JournalHistoryModal } from '../../src/features/traceability/components/JournalHistoryModal';
import ArtisanBatchQrPage from '../../src/features/traceability/pages/ArtisanBatchQrPage';
import ArtisanBatchStagesPage from '../../src/features/traceability/pages/ArtisanBatchStagesPage';
import ArtisanBatchesPage from '../../src/features/traceability/pages/ArtisanBatchesPage';
import PublicTraceabilityPage from '../../src/features/traceability/pages/PublicTraceabilityPage';
import {
  batchFormSchema,
  buildPublicTraceFullUrl,
  buildPublicTracePath,
  journalEntryFormResolver,
  toIsoUtcFromLocalDateTime,
  toLocalDateTimeInputValue,
  toWorkshopPublicRoute,
} from '../../src/features/traceability/schemas/traceability.schema';
import type {
  BatchDto,
  JournalEntryDto,
  PublicTraceDto,
} from '../../src/features/traceability/types/traceability.types';
import { ApiError } from '../../src/lib/api-client';

const ARTISAN_USER: AuthUser = {
  id: '201',
  username: 'artisan_demo',
  display_name: 'Nghệ nhân Bùi Thu',
  role: 'artisan',
  workshop_id: '301',
  session_level: 'normal',
};

function makeAuthValue(user: AuthUser | null): AuthContextValue {
  return {
    user,
    isLoading: false,
    refreshSession: vi.fn().mockResolvedValue(user),
    setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
    clearSession: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
}

function renderWithProviders(
  node: React.ReactElement,
  options: {
    readonly queryClient: QueryClient;
    readonly initialEntries?: string[];
    readonly user?: AuthUser | null;
  },
): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: options.queryClient },
      createElement(
        ToastProvider,
        null,
        createElement(
          AuthContext.Provider,
          { value: makeAuthValue(options.user ?? null) },
          createElement(
            MemoryRouter,
            { initialEntries: options.initialEntries ?? ['/'] },
            node,
          ),
        ),
      ),
    ),
  );
}

const DRAFT_BATCH: BatchDto = {
  id: '902',
  name: 'Mẻ đĩa cảnh tháng 12',
  status: 'draft',
  qr_token: 'demo-draft-902',
  trace_url: null,
  published_at: null,
  created_at: '2026-11-10T07:00:00.000Z',
  updated_at: '2026-11-10T07:00:00.000Z',
};

const PUBLISHED_BATCH: BatchDto = {
  id: '901',
  name: 'Mẻ cốc men trắng 300ml',
  status: 'published',
  qr_token: 'demo-bat-trang-901',
  trace_url: '/api/v1/trace/demo-bat-trang-901',
  published_at: '2026-11-10T08:00:00.000Z',
  created_at: '2026-11-08T07:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
};

const SAMPLE_ENTRY: JournalEntryDto = {
  id: '1001',
  batch_id: '901',
  stage: 'Nung lò gas 1.280°C',
  performed_at: '2026-11-09T12:30:00.000Z',
  notes: 'Giữ nhiệt đỉnh 36 giờ, hạ nguội tự nhiên.',
  images: [
    {
      id: '801',
      thumbnail_url: '/api/v1/media/current/journal_entry/1001/images/801/thumbnail',
      display_url: '/api/v1/media/current/journal_entry/1001/images/801/display',
    },
  ],
  created_at: '2026-11-09T13:00:00.000Z',
  updated_at: '2026-11-09T13:00:00.000Z',
};

describe('traceability schemas & helpers', () => {
  it('validates batch and journal forms and converts Vietnam local datetime cleanly', async () => {
    expect(batchFormSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(batchFormSchema.safeParse({ name: '  Mẻ ấm chén  ' }).success).toBe(true);

    expect(toIsoUtcFromLocalDateTime('2026-11-10T14:30')).toBe('2026-11-10T07:30:00.000Z');
    expect(toLocalDateTimeInputValue('2026-11-10T07:30:00.000Z')).toBe('2026-11-10T14:30');
    expect(toIsoUtcFromLocalDateTime('2026-02-31T10:00')).toBeNull();

    const invalid = await journalEntryFormResolver(
      { stage: ' ', performed_at: 'invalid', notes: '' },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    );
    expect(invalid.errors.stage?.message).toContain('tên công đoạn');
    expect(invalid.errors.performed_at?.message).toContain('thời điểm thực hiện');
  });

  it('builds public trace URLs, workshop routes, and query strings safely', () => {
    expect(buildPublicTracePath('demo-bat-trang-901')).toBe('/traceability/demo-bat-trang-901');
    expect(buildPublicTraceFullUrl('demo-bat-trang-901', 'https://vcraft.vn/')).toBe(
      'https://vcraft.vn/traceability/demo-bat-trang-901',
    );
    expect(toWorkshopPublicRoute('/api/v1/workshops/301')).toBe('/workshops/301');
    expect(toWorkshopPublicRoute('/workshops/301')).toBe('/workshops/301');
    expect(toWorkshopPublicRoute('https://evil.example/workshops/301')).toBeNull();
    expect(toWorkshopPublicRoute(null)).toBeNull();

    expect(
      buildArtisanBatchesQuery({ status: 'published', search: '  men lam  ', page: 2, limit: 20 }),
    ).toBe('page=2&limit=20&status=published&search=men+lam');
  });
});

describe('ArtisanBatchesPage (SCR-ART-04)', () => {
  it('renders batch rows with draft rename action and links to stages & QR', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      traceabilityQueryKeys.artisanBatches({
        status: undefined,
        search: undefined,
        page: 1,
        limit: 20,
      }),
      {
        data: [PUBLISHED_BATCH, DRAFT_BATCH],
        pagination: { page: 1, limit: 20, total_records: 2, total_pages: 1 },
      },
    );

    const html = renderWithProviders(createElement(ArtisanBatchesPage), {
      queryClient,
      initialEntries: ['/artisan/batches'],
      user: ARTISAN_USER,
    });

    expect(html).toContain('Quản lý Lô sản xuất');
    expect(html).toContain('Mẻ cốc men trắng 300ml');
    expect(html).toContain('Mẻ đĩa cảnh tháng 12');
    expect(html).toContain('href="/artisan/batches/901/stages"');
    expect(html).toContain('href="/artisan/batches/901/qr"');
    expect(html).toContain('Đổi tên');
  });
});

describe('ArtisanBatchStagesPage (SCR-ART-05) & JournalHistoryModal', () => {
  it('shows publish and delete actions for draft batches, hides edit history button', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(traceabilityQueryKeys.artisanBatch('902'), { data: DRAFT_BATCH });
    queryClient.setQueryData(traceabilityQueryKeys.artisanBatchJournal('902', 1, 20), {
      data: [{ ...SAMPLE_ENTRY, batch_id: '902' }],
      pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    });

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/artisan/batches/:id/stages',
          element: createElement(ArtisanBatchStagesPage),
        }),
      ),
      {
        queryClient,
        initialEntries: ['/artisan/batches/902/stages'],
        user: ARTISAN_USER,
      },
    );

    expect(html).toContain('Công bố lô gốm');
    expect(html).toContain('Nung lò gas 1.280°C');
    expect(html).toContain('Xóa');
    expect(html).not.toContain('Lịch sử sửa');
  });

  it('shows edit history button and hides publish/delete for published batches', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(traceabilityQueryKeys.artisanBatch('901'), { data: PUBLISHED_BATCH });
    queryClient.setQueryData(traceabilityQueryKeys.artisanBatchJournal('901', 1, 20), {
      data: [SAMPLE_ENTRY],
      pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    });

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/artisan/batches/:id/stages',
          element: createElement(ArtisanBatchStagesPage),
        }),
      ),
      {
        queryClient,
        initialEntries: ['/artisan/batches/901/stages'],
        user: ARTISAN_USER,
      },
    );

    expect(html).toContain('Lịch sử sửa');
    expect(html).not.toContain('Công bố lô gốm');
    expect(html).not.toContain('>Xóa<');
  });

  it('renders journal edit history snapshots with previous stage and editor', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(traceabilityQueryKeys.journalHistory('901', '1001', 1, 10), {
      data: [
        {
          id: '1101',
          journal_entry_id: '1001',
          prev_stage: 'Nung lò 1.250°C',
          prev_performed_at: '2026-11-09T11:00:00.000Z',
          prev_notes: 'Ghi chú ban đầu trước chỉnh sửa',
          images: [
            {
              id: '801',
              thumbnail_url: '/api/v1/media/history/1101/images/801/thumbnail',
              display_url: '/api/v1/media/history/1101/images/801/display',
            },
          ],
          edited_by: { id: '201', display_name: 'Nghệ nhân Bùi Thu' },
          edited_at: '2026-11-10T09:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 10, total_records: 1, total_pages: 1 },
    });

    const html = renderWithProviders(
      createElement(JournalHistoryModal, {
        batchId: '901',
        entry: SAMPLE_ENTRY,
        onClose: () => {},
        onPreviewImage: () => {},
      }),
      {
        queryClient,
        user: ARTISAN_USER,
      },
    );

    expect(html).toContain('Nung lò 1.250°C');
    expect(html).toContain('Nghệ nhân Bùi Thu');
    expect(html).toContain('Ảnh trước khi sửa (1 ảnh)');
  });
});

describe('ArtisanBatchQrPage (SCR-ART-06)', () => {
  it('renders draft warning for unpublished batch and public preview link for published batch', () => {
    const draftClient = new QueryClient();
    draftClient.setQueryData(traceabilityQueryKeys.artisanBatch('902'), { data: DRAFT_BATCH });

    const draftHtml = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/artisan/batches/:id/qr',
          element: createElement(ArtisanBatchQrPage),
        }),
      ),
      {
        queryClient: draftClient,
        initialEntries: ['/artisan/batches/902/qr'],
        user: ARTISAN_USER,
      },
    );

    expect(draftHtml).toContain('Lô gốm đang ở trạng thái Nháp');
    expect(draftHtml).toContain('không thay thế chứng nhận kiểm định chất lượng');
    expect(draftHtml).not.toContain('Mở trang truy xuất công khai');

    const pubClient = new QueryClient();
    pubClient.setQueryData(traceabilityQueryKeys.artisanBatch('901'), { data: PUBLISHED_BATCH });

    const pubHtml = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/artisan/batches/:id/qr',
          element: createElement(ArtisanBatchQrPage),
        }),
      ),
      {
        queryClient: pubClient,
        initialEntries: ['/artisan/batches/901/qr'],
        user: ARTISAN_USER,
      },
    );

    expect(pubHtml).toContain('Tải PNG (in tem)');
    expect(pubHtml).toContain('Tải SVG (vector)');
    expect(pubHtml).toContain('href="/traceability/demo-bat-trang-901"');
  });
});

describe('PublicTraceabilityPage (SCR-PUB-07)', () => {
  const baseTrace: PublicTraceDto = {
    batch_name: 'Mẻ bình tỳ bà men lam',
    published_at: '2026-11-10T08:00:00.000Z',
    updated_at: '2026-11-10T09:00:00.000Z',
    workshop: {
      name: 'Xưởng gốm Bùi Thu',
      is_profile_available: true,
      profile_url: '/api/v1/workshops/301',
    },
    journal_entries: [SAMPLE_ENTRY],
    journal_pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    disclaimer: 'Nhật ký sản xuất do hộ gia đình tự chịu trách nhiệm cung cấp nội dung.',
  };

  it('renders timeline, disclaimer, and workshop profile link when workshop is public', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(traceabilityQueryKeys.publicTrace('demo-bat-trang-901', 1, 20), {
      data: baseTrace,
    });

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/traceability/:batchCode',
          element: createElement(PublicTraceabilityPage),
        }),
      ),
      {
        queryClient,
        initialEntries: ['/traceability/demo-bat-trang-901'],
      },
    );

    expect(html).toContain('Mẻ bình tỳ bà men lam');
    expect(html).toContain('Nung lò gas 1.280°C');
    expect(html).toContain(baseTrace.disclaimer);
    expect(html).toContain('href="/workshops/301"');
    expect(html).toContain('Xem hồ sơ xưởng');
  });

  it('renders plain workshop name without profile link when workshop is suspended or hidden (BR-04/05)', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(traceabilityQueryKeys.publicTrace('demo-suspended-901', 1, 20), {
      data: {
        ...baseTrace,
        workshop: {
          name: 'Xưởng gốm Bùi Thu',
          is_profile_available: false,
          profile_url: null,
        },
      },
    });

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/traceability/:batchCode',
          element: createElement(PublicTraceabilityPage),
        }),
      ),
      {
        queryClient,
        initialEntries: ['/traceability/demo-suspended-901'],
      },
    );

    expect(html).toContain('Xưởng gốm Bùi Thu');
    expect(html).not.toContain('href="/workshops/');
    expect(html).not.toContain('Xem hồ sơ xưởng');
  });

  it('renders 404 card when QR token is invalid or batch is still draft', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } },
    });
    await queryClient
      .fetchQuery({
        queryKey: traceabilityQueryKeys.publicTrace('unknown-qr', 1, 20),
        queryFn: async () => {
          throw new ApiError({ status: 404, code: 'RESOURCE_NOT_FOUND' });
        },
      })
      .catch(() => undefined);

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/traceability/:batchCode',
          element: createElement(PublicTraceabilityPage),
        }),
      ),
      {
        queryClient,
        initialEntries: ['/traceability/unknown-qr'],
      },
    );

    expect(html).toContain('404');
    expect(html).toContain('Không tìm thấy thông tin truy xuất lô gốm');
  });
});
