import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('leaflet', () => ({
  default: {
    divIcon: vi.fn(() => ({})),
  },
}));

vi.mock('react-leaflet', () => ({
  MapContainer: () => null,
  TileLayer: () => null,
  Marker: () => null,
  Popup: () => null,
  useMap: () => ({ flyTo: vi.fn() }),
  useMapEvents: () => null,
}));
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { workshopsQueryKeys } from '../../src/features/workshops/api/queryKeys';
import AdminArtisansPage from '../../src/features/workshops/admin/pages/AdminArtisansPage';
import ArtisanDashboardPage from '../../src/features/workshops/artisan/pages/ArtisanDashboardPage';
import ArtisanProfilePage from '../../src/features/workshops/artisan/pages/ArtisanProfilePage';
import VillageMapPage from '../../src/features/workshops/public/pages/VillageMapPage';
import WorkshopDetailPage from '../../src/features/workshops/public/pages/WorkshopDetailPage';
import WorkshopsListPage from '../../src/features/workshops/public/pages/WorkshopsListPage';
import {
  adminResetPasswordSchema,
  artisanProfileSchema,
  changeWorkshopStatusSchema,
  createArtisanSchema,
} from '../../src/features/workshops/schemas/workshop.schema';
import type {
  AdminWorkshopsListResponse,
  OwnWorkshopResponse,
  PublicWorkshopDetailResponse,
  PublicWorkshopsListResponse,
} from '../../src/features/workshops/types/workshop.types';

function renderWithProviders(
  node: ReturnType<typeof createElement>,
  queryClient: QueryClient,
  initialEntry = '/',
): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        ToastProvider,
        null,
        createElement(MemoryRouter, { initialEntries: [initialEntry] }, node),
      ),
    ),
  );
}

describe('workshops schemas', () => {
  it('validates createArtisanSchema, adminResetPasswordSchema, and changeWorkshopStatusSchema', () => {
    expect(
      createArtisanSchema.safeParse({
        username: 'ab',
        workshop_name: 'Xưởng A',
        address: '',
      }).success,
    ).toBe(false);

    expect(
      createArtisanSchema.safeParse({
        username: 'gom_minh_long',
        workshop_name: 'Xưởng gốm Minh Long',
        address: 'Bát Tràng, Hà Nội',
      }).success,
    ).toBe(true);

    expect(
      adminResetPasswordSchema.safeParse({
        admin_current_password: '',
        reason: 'Quên mật khẩu',
        verification_evidence: 'CCCD',
      }).success,
    ).toBe(false);

    expect(
      changeWorkshopStatusSchema.safeParse({
        status: 'suspended',
        reason: '   ',
      }).success,
    ).toBe(false);
  });

  it('enforces paired latitude and longitude in artisanProfileSchema', () => {
    expect(
      artisanProfileSchema.safeParse({
        name: 'Xưởng gốm An Nhiên',
        address: 'Xóm 2, Bát Tràng',
        story: 'Nghề gốm truyền thống 3 đời.',
        latitude: '20.9765',
        longitude: '',
      }).success,
    ).toBe(false);

    expect(
      artisanProfileSchema.safeParse({
        name: 'Xưởng gốm An Nhiên',
        address: 'Xóm 2, Bát Tràng',
        story: 'Nghề gốm truyền thống 3 đời.',
        latitude: '20.9765',
        longitude: '105.9154',
      }).success,
    ).toBe(true);

    expect(
      artisanProfileSchema.safeParse({
        name: 'Xưởng gốm An Nhiên',
        address: '',
        story: '',
        latitude: '',
        longitude: '',
      }).success,
    ).toBe(true);
  });
});

describe('Workshops pages SSR render', () => {
  it('renders VillageMapPage and WorkshopsListPage with seeded public workshops', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const listResponse: PublicWorkshopsListResponse = {
      data: [
        {
          id: '5',
          name: 'Xưởng gốm Thanh Hải',
          address: 'Xóm 2, Giang Cao, Bát Tràng',
          avatar_url: null,
          latitude: 20.9765,
          longitude: 105.9154,
          accepting_visitors: true,
        },
      ],
      pagination: { page: 1, limit: 100, total_records: 1, total_pages: 1 },
    };

    queryClient.setQueryData(
      workshopsQueryKeys.publicList({
        page: 1,
        limit: 100,
        search: undefined,
        accepting_visitors: undefined,
      }),
      listResponse,
    );
    queryClient.setQueryData(
      workshopsQueryKeys.publicList({
        page: 1,
        limit: 12,
        search: undefined,
        accepting_visitors: undefined,
      }),
      { ...listResponse, pagination: { page: 1, limit: 12, total_records: 1, total_pages: 1 } },
    );

    const mapHtml = renderWithProviders(createElement(VillageMapPage), queryClient, '/map');
    expect(mapHtml).toContain('Bản đồ số làng gốm Bát Tràng');
    expect(mapHtml).toContain('Xưởng gốm Thanh Hải');
    expect(mapHtml).toContain('Chỉ hiện xưởng đang mở cửa đón khách');

    const listHtml = renderWithProviders(
      createElement(WorkshopsListPage),
      queryClient,
      '/workshops',
    );
    expect(listHtml).toContain('Khám phá xưởng gốm Bát Tràng');
    expect(listHtml).toContain('Xưởng gốm Thanh Hải');
    expect(listHtml).toContain('/workshops/5');
  });

  it('renders WorkshopDetailPage with story and certificates', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const detailResponse: PublicWorkshopDetailResponse = {
      data: {
        id: '5',
        name: 'Xưởng gốm Thanh Hải',
        address: 'Xóm 2, Giang Cao, Bát Tràng',
        avatar_url: null,
        latitude: 20.9765,
        longitude: 105.9154,
        accepting_visitors: true,
        story: 'Ba thế hệ gìn giữ men lam cổ và kỹ thuật vuốt tay truyền thống.',
        images: [],
        certificates: [
          {
            id: '11',
            name: 'Nghệ nhân Ưu tú Hà Nội',
            image: {
              id: '91',
              thumbnail_url: '/api/v1/media/current/certificate/11/images/91/thumbnail',
              display_url: '/api/v1/media/current/certificate/11/images/91/display',
            },
          },
        ],
      },
    };
    queryClient.setQueryData(workshopsQueryKeys.publicDetail('5'), detailResponse);

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/workshops/:id',
          element: createElement(WorkshopDetailPage),
        }),
      ),
      queryClient,
      '/workshops/5',
    );

    expect(html).toContain('Xưởng gốm Thanh Hải');
    expect(html).toContain('Ba thế hệ gìn giữ men lam cổ');
    expect(html).toContain('Nghệ nhân Ưu tú Hà Nội');
  });

  it('renders AdminArtisansPage, ArtisanDashboardPage, and ArtisanProfilePage', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const ownWorkshop: OwnWorkshopResponse = {
      data: {
        id: '5',
        name: 'Xưởng gốm Thanh Hải',
        address: 'Xóm 2, Bát Tràng',
        story: 'Câu chuyện nghề',
        avatar_url: null,
        latitude: 20.9765,
        longitude: 105.9154,
        accepting_visitors: true,
        images: [],
        certificates: [],
        status: 'active',
        is_profile_public: false,
        missing_public_fields: ['images'],
        created_at: '2026-11-10T08:00:00.000Z',
        updated_at: '2026-11-10T08:00:00.000Z',
      },
    };
    const adminList: AdminWorkshopsListResponse = {
      data: [
        {
          ...ownWorkshop.data,
          account: {
            id: '12',
            username: 'gom_thanh_hai',
            display_name: 'Thanh Hải',
            role: 'artisan',
            workshop_id: '5',
          },
        },
      ],
      pagination: { page: 1, limit: 20, total_records: 1, total_pages: 1 },
    };

    queryClient.setQueryData(workshopsQueryKeys.own(), ownWorkshop);
    queryClient.setQueryData(
      workshopsQueryKeys.adminList({
        page: 1,
        limit: 20,
        status: undefined,
        search: undefined,
      }),
      adminList,
    );

    const adminHtml = renderWithProviders(
      createElement(AdminArtisansPage),
      queryClient,
      '/admin/artisans',
    );
    expect(adminHtml).toContain('Quản lý hộ gốm &amp; tài khoản');
    expect(adminHtml).toContain('gom_thanh_hai');
    expect(adminHtml).toContain('+ Cấp tài khoản mới');

    const dashboardHtml = renderWithProviders(
      createElement(ArtisanDashboardPage),
      queryClient,
      '/artisan/dashboard',
    );
    expect(dashboardHtml).toContain('Trạng thái mở cửa đón khách');
    expect(dashboardHtml).toContain('Hồ sơ xưởng chưa hiển thị công khai');
    expect(dashboardHtml).toContain('Ít nhất 1 ảnh xưởng');

    const profileHtml = renderWithProviders(
      createElement(ArtisanProfilePage),
      queryClient,
      '/artisan/profile',
    );
    expect(profileHtml).toContain('Quản lý hồ sơ xưởng gốm');
    expect(profileHtml).toContain('Ghim vị trí trên bản đồ');
    expect(profileHtml).toContain('Thư viện ảnh xưởng');
  });
});
