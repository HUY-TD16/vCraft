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
import {
  buildArtisanProductsQuery,
  buildPublicProductsQuery,
} from '../../src/features/catalog/api/products.api';
import { catalogQueryKeys } from '../../src/features/catalog/api/queryKeys';
import { ArtisanProductFormModal } from '../../src/features/catalog/components/ArtisanProductFormModal';
import ArtisanProductsPage from '../../src/features/catalog/pages/ArtisanProductsPage';
import CatalogListPage from '../../src/features/catalog/pages/CatalogListPage';
import ProductDetailPage from '../../src/features/catalog/pages/ProductDetailPage';
import {
  extractQrTokenFromTraceUrl,
  productFormResolver,
  productFormSchema,
} from '../../src/features/catalog/schemas/product.schema';
import type { OwnProduct } from '../../src/features/catalog/types/product.types';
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

describe('product schema & query helpers', () => {
  it('validates product form fields and rejects invalid price or missing IDs', async () => {
    const valid = productFormSchema.safeParse({
      name: '  Bộ ấm chén men lam  ',
      category_id: '11',
      batch_id: '901',
      price: '450000',
      description: '  Men lam cổ vẽ tay  ',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe('Bộ ấm chén men lam');
      expect(valid.data.description).toBe('Men lam cổ vẽ tay');
    }

    const invalid = await productFormResolver(
      { name: '   ', category_id: '', batch_id: 'abc', price: '0', description: '' },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    );
    expect(invalid.errors.name?.message).toContain('tên sản phẩm');
    expect(invalid.errors.category_id?.message).toContain('phân loại');
    expect(invalid.errors.batch_id?.message).toContain('lô sản xuất');
    expect(invalid.errors.price?.message).toContain('số nguyên dương');
  });

  it('extracts qr token from backend trace_url safely', () => {
    expect(extractQrTokenFromTraceUrl('/api/v1/trace/demo-bat-trang-901')).toBe(
      'demo-bat-trang-901',
    );
    expect(extractQrTokenFromTraceUrl(null)).toBeNull();
    expect(extractQrTokenFromTraceUrl('/api/v1/other/123')).toBeNull();
  });

  it('builds strict query strings for public and artisan product lists', () => {
    const publicQuery = buildPublicProductsQuery({
      categoryId: '11',
      workshopId: '301',
      page: 2,
      limit: 12,
    });
    expect(publicQuery).toBe('page=2&limit=12&category_id=11&workshop_id=301');
    expect(publicQuery).not.toContain('search=');

    const artisanQuery = buildArtisanProductsQuery({
      status: 'draft',
      categoryId: '11',
      batchId: '901',
      search: '  bình hút lộc  ',
      page: 1,
      limit: 20,
    });
    expect(artisanQuery).toContain('status=draft');
    expect(artisanQuery).toContain('category_id=11');
    expect(artisanQuery).toContain('batch_id=901');
    expect(artisanQuery).toContain('search=');
  });
});

describe('CatalogListPage (SCR-PUB-05)', () => {
  it('renders categories, workshop filter, product cards and pagination', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQueryKeys.publicCategories(1, 100), {
      data: [
        { id: '11', name: 'Ấm, chén và cốc', is_active: true },
        { id: '12', name: 'Bình, lọ và đồ trang trí', is_active: true },
      ],
      pagination: { page: 1, limit: 100, total_records: 2, total_pages: 1 },
    });
    queryClient.setQueryData(catalogQueryKeys.publicWorkshops(1, 100), {
      data: [{ id: '301', name: 'Xưởng gốm Bùi Thu' }],
      pagination: { page: 1, limit: 100, total_records: 1, total_pages: 1 },
    });
    queryClient.setQueryData(
      catalogQueryKeys.publicProducts({
        categoryId: undefined,
        workshopId: undefined,
        page: 1,
        limit: 12,
      }),
      {
        data: [
          {
            id: '701',
            name: 'Bộ ấm chén men lam vẽ sen',
            price: 450000,
            category: { id: '11', name: 'Ấm, chén và cốc' },
            workshop: { id: '301', name: 'Xưởng gốm Bùi Thu' },
            thumbnail_url: '/api/v1/media/current/product/701/images/801/thumbnail',
          },
        ],
        pagination: { page: 1, limit: 12, total_records: 18, total_pages: 2 },
      },
    );

    const html = renderWithProviders(createElement(CatalogListPage), {
      queryClient,
      initialEntries: ['/catalog'],
    });

    expect(html).toContain('Danh mục sản phẩm gốm');
    expect(html).toContain('Bộ ấm chén men lam vẽ sen');
    expect(html).toContain('450.000 đ');
    expect(html).toContain('Xưởng gốm Bùi Thu');
    expect(html).toContain('href="/catalog/701"');
    expect(html).toContain('(18 mục)');
  });

  it('renders filtered EmptyState when no products match active filter', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQueryKeys.publicCategories(1, 100), {
      data: [{ id: '11', name: 'Ấm, chén và cốc', is_active: true }],
      pagination: { page: 1, limit: 100, total_records: 1, total_pages: 1 },
    });
    queryClient.setQueryData(catalogQueryKeys.publicWorkshops(1, 100), {
      data: [],
      pagination: { page: 1, limit: 100, total_records: 0, total_pages: 1 },
    });
    queryClient.setQueryData(
      catalogQueryKeys.publicProducts({
        categoryId: '11',
        workshopId: undefined,
        page: 1,
        limit: 12,
      }),
      {
        data: [],
        pagination: { page: 1, limit: 12, total_records: 0, total_pages: 1 },
      },
    );

    const html = renderWithProviders(createElement(CatalogListPage), {
      queryClient,
      initialEntries: ['/catalog?category_id=11'],
    });

    expect(html).toContain('Không có sản phẩm khớp bộ lọc');
    expect(html).toContain('Xem tất cả sản phẩm');
  });
});

describe('ProductDetailPage (SCR-PUB-06)', () => {
  it('renders product detail, workshop link, and QR traceability link', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQueryKeys.publicProduct('701'), {
      data: {
        id: '701',
        name: 'Bình tỳ bà men lam cổ',
        price: 1250000,
        description: 'Nung 1.280 độ C, vẽ tay thủ công.',
        category: { id: '12', name: 'Bình, lọ và đồ trang trí' },
        workshop: { id: '301', name: 'Xưởng gốm Bùi Thu' },
        images: [
          {
            id: '801',
            thumbnail_url: '/api/v1/media/current/product/701/images/801/thumbnail',
            display_url: '/api/v1/media/current/product/701/images/801/display',
          },
          {
            id: '802',
            thumbnail_url: '/api/v1/media/current/product/701/images/802/thumbnail',
            display_url: '/api/v1/media/current/product/701/images/802/display',
          },
        ],
        batch: {
          id: '901',
          name: 'Mẻ bình tỳ bà tháng 11',
          trace_url: '/api/v1/trace/demo-bat-trang-901',
        },
      },
    });

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/catalog/:id', element: createElement(ProductDetailPage) }),
      ),
      {
        queryClient,
        initialEntries: ['/catalog/701'],
      },
    );

    expect(html).toContain('Bình tỳ bà men lam cổ');
    expect(html).toContain('1.250.000 đ');
    expect(html).toContain('Nung 1.280 độ C, vẽ tay thủ công.');
    expect(html).toContain('href="/workshops/301"');
    expect(html).toContain('href="/traceability/demo-bat-trang-901"');
    expect(html).toContain('Xem ảnh 2');
  });

  it('renders 404 card when product is missing or not public', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } },
    });
    await queryClient
      .fetchQuery({
        queryKey: catalogQueryKeys.publicProduct('999'),
        queryFn: async () => {
          throw new ApiError({ status: 404, code: 'RESOURCE_NOT_FOUND' });
        },
      })
      .catch(() => undefined);

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/catalog/:id', element: createElement(ProductDetailPage) }),
      ),
      {
        queryClient,
        initialEntries: ['/catalog/999'],
      },
    );

    expect(html).toContain('404');
    expect(html).toContain('Không tìm thấy sản phẩm');
  });
});

describe('ArtisanProductsPage (SCR-ART-03) & FormModal', () => {
  const sampleProducts: OwnProduct[] = [
    {
      id: '701',
      name: 'Cốc gốm men trắng',
      price: 45000,
      description: 'Cốc 300ml',
      category: { id: '11', name: 'Ấm, chén và cốc' },
      workshop: { id: '301', name: 'Xưởng gốm Bùi Thu' },
      images: [
        {
          id: '801',
          thumbnail_url: '/api/v1/media/current/product/701/images/801/thumbnail',
          display_url: '/api/v1/media/current/product/701/images/801/display',
        },
      ],
      batch: { id: '901', name: 'Lô cốc tháng 11', trace_url: '/api/v1/trace/demo-901' },
      status: 'published',
      published_at: '2026-11-10T08:00:00.000Z',
      created_at: '2026-11-09T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
    },
    {
      id: '702',
      name: 'Đĩa cảnh vẽ tay (Nháp)',
      price: 320000,
      description: null,
      category: { id: '12', name: 'Bình, lọ và đồ trang trí' },
      workshop: { id: '301', name: 'Xưởng gốm Bùi Thu' },
      images: [],
      batch: { id: '902', name: 'Lô đĩa mới', trace_url: null },
      status: 'draft',
      published_at: null,
      created_at: '2026-11-10T09:00:00.000Z',
      updated_at: '2026-11-10T09:00:00.000Z',
    },
  ];

  it('renders artisan product rows, status badges, batch links, and conditional actions', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      catalogQueryKeys.artisanProducts({
        status: undefined,
        categoryId: undefined,
        batchId: undefined,
        search: undefined,
        page: 1,
        limit: 20,
      }),
      {
        data: sampleProducts,
        pagination: { page: 1, limit: 20, total_records: 2, total_pages: 1 },
      },
    );
    queryClient.setQueryData(catalogQueryKeys.publicCategories(1, 100), {
      data: [{ id: '11', name: 'Ấm, chén và cốc', is_active: true }],
      pagination: { page: 1, limit: 100, total_records: 1, total_pages: 1 },
    });
    queryClient.setQueryData(catalogQueryKeys.artisanBatches(), {
      data: [
        { id: '901', name: 'Lô cốc tháng 11', status: 'published', qr_token: 'demo-901', trace_url: '/api/v1/trace/demo-901' },
      ],
      pagination: { page: 1, limit: 100, total_records: 1, total_pages: 1 },
    });

    const html = renderWithProviders(createElement(ArtisanProductsPage), {
      queryClient,
      initialEntries: ['/artisan/products'],
      user: ARTISAN_USER,
    });

    expect(html).toContain('Quản lý sản phẩm xưởng');
    expect(html).toContain('Cốc gốm men trắng');
    expect(html).toContain('Đĩa cảnh vẽ tay (Nháp)');
    expect(html).toContain('href="/artisan/batches/901/stages"');
    expect(html).toContain('Lô đã công bố');
    expect(html).toContain('Lô còn nháp');
    expect(html).toContain('Đã công bố');
    expect(html).toContain('Nháp');
    expect(html).toContain('Ẩn');
    expect(html).toContain('Công bố');
    expect(html).toContain('Xóa');
  });

  it('locks batch selector in form modal when editing a product linked to a published batch', () => {
    const queryClient = new QueryClient();
    const html = renderWithProviders(
      createElement(ArtisanProductFormModal, {
        isOpen: true,
        editing: sampleProducts[0],
        categories: [{ id: '12', name: 'Bình, lọ và đồ trang trí', is_active: true }],
        batches: [
          {
            id: '901',
            name: 'Lô cốc tháng 11',
            status: 'published',
            qr_token: 'demo-901',
            trace_url: '/api/v1/trace/demo-901',
          },
        ],
        onClose: () => {},
      }),
      {
        queryClient,
        user: ARTISAN_USER,
      },
    );

    expect(html).toContain('Chỉnh sửa sản phẩm');
    expect(html).toContain('không thể chuyển sản phẩm sang lô khác (BR-07)');
    expect(html).toContain('Ấm, chén và cốc (Đã tạm ngừng)');
    expect(html).toContain('disabled=""');
  });
});
