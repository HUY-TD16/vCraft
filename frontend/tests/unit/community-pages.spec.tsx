import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { communityQueryKeys } from '../../src/features/community/api/queryKeys';
import AdminCommunityPage from '../../src/features/community/admin/pages/AdminCommunityPage';
import CommunityDetailPage from '../../src/features/community/public/pages/CommunityDetailPage';
import CommunityListPage from '../../src/features/community/public/pages/CommunityListPage';
import { newsFormSchema } from '../../src/features/community/schemas/news.schema';
import type {
  AdminNewsListResponse,
  PublicNewsDetailResponse,
  PublicNewsListResponse,
} from '../../src/features/community/types/news.types';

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

describe('newsFormSchema', () => {
  it('rejects empty title, empty content, oversized title, or invalid post_type', () => {
    expect(
      newsFormSchema.safeParse({ title: '   ', post_type: 'announcement', content: 'Nội dung' })
        .success,
    ).toBe(false);

    expect(
      newsFormSchema.safeParse({ title: 'Tiêu đề', post_type: 'announcement', content: '  ' })
        .success,
    ).toBe(false);

    expect(
      newsFormSchema.safeParse({
        title: 'a'.repeat(301),
        post_type: 'material',
        content: 'Nội dung hợp lệ',
      }).success,
    ).toBe(false);

    expect(
      newsFormSchema.safeParse({
        title: 'Tiêu đề',
        post_type: 'unknown_type',
        content: 'Nội dung hợp lệ',
      }).success,
    ).toBe(false);
  });

  it('accepts valid news post payload', () => {
    const parsed = newsFormSchema.safeParse({
      title: '  Lịch cắt điện xóm 2  ',
      post_type: 'power_schedule',
      content: '  Cắt điện từ 8h đến 11h ngày mai.  ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe('Lịch cắt điện xóm 2');
      expect(parsed.data.content).toBe('Cắt điện từ 8h đến 11h ngày mai.');
    }
  });
});

describe('Community pages SSR render', () => {
  it('renders CommunityListPage with seeded public news items and VN time', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const listResponse: PublicNewsListResponse = {
      data: [
        {
          id: '10',
          title: 'Thông báo nguồn đất sét trắng quý IV',
          post_type: 'material',
          status: 'published',
          published_at: '2026-11-20T02:30:00.000Z',
          created_at: '2026-11-20T02:00:00.000Z',
          updated_at: '2026-11-20T02:30:00.000Z',
        },
      ],
      pagination: {
        page: 1,
        limit: 10,
        total_records: 1,
        total_pages: 1,
      },
    };
    queryClient.setQueryData(
      communityQueryKeys.publicList({ page: 1, limit: 10, post_type: undefined }),
      listResponse,
    );

    const html = renderWithProviders(
      createElement(CommunityListPage),
      queryClient,
      '/community',
    );

    expect(html).toContain('Bảng tin cộng đồng làng nghề');
    expect(html).toContain('Thông báo nguồn đất sét trắng quý IV');
    expect(html).toContain('Nguyên liệu &amp; vật tư');
    expect(html).toContain('09:30 20/11/2026');
    expect(html).toContain('/community/10');
  });

  it('renders CommunityDetailPage with seeded article content', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const detailResponse: PublicNewsDetailResponse = {
      data: {
        id: '10',
        title: 'Chính sách hỗ trợ lò gas sạch',
        post_type: 'support_policy',
        status: 'published',
        content: 'Ban quản lý hỗ trợ 30% chi phí chuyển đổi lò gas cho hộ gốm đăng ký trong tháng 12.',
        published_at: '2026-11-21T03:00:00.000Z',
        created_at: '2026-11-21T03:00:00.000Z',
        updated_at: '2026-11-21T03:00:00.000Z',
      },
    };
    queryClient.setQueryData(communityQueryKeys.publicDetail('10'), detailResponse);

    const html = renderWithProviders(
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/community/:id',
          element: createElement(CommunityDetailPage),
        }),
      ),
      queryClient,
      '/community/10',
    );

    expect(html).toContain('Chính sách hỗ trợ lò gas sạch');
    expect(html).toContain('Ban quản lý hỗ trợ 30% chi phí chuyển đổi lò gas');
    expect(html).toContain('Chính sách hỗ trợ');
    expect(html).toContain('10:00 21/11/2026');
  });

  it('renders AdminCommunityPage with published and draft rows', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const adminResponse: AdminNewsListResponse = {
      data: [
        {
          id: '21',
          title: 'Thông báo hội chợ gốm cuối năm',
          post_type: 'announcement',
          status: 'published',
          content: 'Chi tiết hội chợ',
          published_at: '2026-11-22T01:00:00.000Z',
          created_at: '2026-11-22T01:00:00.000Z',
          updated_at: '2026-11-22T01:00:00.000Z',
          created_by: '1',
          updated_by: null,
        },
        {
          id: '22',
          title: 'Bản nháp lịch bảo trì điện tháng 12',
          post_type: 'power_schedule',
          status: 'draft',
          content: 'Nội dung nháp',
          published_at: null,
          created_at: '2026-11-22T02:00:00.000Z',
          updated_at: '2026-11-22T02:00:00.000Z',
          created_by: '1',
          updated_by: '1',
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total_records: 2,
        total_pages: 1,
      },
    };
    queryClient.setQueryData(
      communityQueryKeys.adminList({
        page: 1,
        limit: 20,
        status: undefined,
        post_type: undefined,
        search: undefined,
      }),
      adminResponse,
    );

    const html = renderWithProviders(
      createElement(AdminCommunityPage),
      queryClient,
      '/admin/community',
    );

    expect(html).toContain('Quản lý tin tức cộng đồng');
    expect(html).toContain('Thông báo hội chợ gốm cuối năm');
    expect(html).toContain('Bản nháp lịch bảo trì điện tháng 12');
    expect(html).toContain('Ẩn bài');
    expect(html).toContain('Công bố');
    expect(html).toContain('+ Tạo bài viết');
  });
});
