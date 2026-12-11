import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import AdminCategoriesPage from '../../src/features/catalog/admin/pages/AdminCategoriesPage';
import { catalogQueryKeys } from '../../src/features/catalog/api/queryKeys';
import { categoryFormSchema } from '../../src/features/catalog/schemas/category.schema';

function renderWithQueryClient(queryClient: QueryClient): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        ToastProvider,
        null,
        createElement(MemoryRouter, null, createElement(AdminCategoriesPage)),
      ),
    ),
  );
}

describe('categoryFormSchema', () => {
  it('validates and trims category names within 1..100 characters', () => {
    expect(categoryFormSchema.safeParse({ name: '   ', is_active: true }).success).toBe(false);
    expect(
      categoryFormSchema.safeParse({ name: 'a'.repeat(101), is_active: true }).success,
    ).toBe(false);

    const valid = categoryFormSchema.safeParse({ name: '  Ấm, chén và cốc  ', is_active: true });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe('Ấm, chén và cốc');
    }
  });
});

describe('AdminCategoriesPage', () => {
  it('renders category rows and pagination when data is present', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQueryKeys.adminCategories(1, 20), {
      data: [
        { id: '11', name: 'Ấm, chén và cốc', is_active: true },
        { id: '12', name: 'Đồ thờ bằng gốm', is_active: false },
      ],
      pagination: { page: 1, limit: 20, total_records: 22, total_pages: 2 },
    });

    const html = renderWithQueryClient(queryClient);
    expect(html).toContain('Quản lý phân loại sản phẩm');
    expect(html).toContain('Ấm, chén và cốc');
    expect(html).toContain('Đang kích hoạt');
    expect(html).toContain('Tạm ẩn');
    expect(html).toContain('(22 mục)');
  });

  it('renders EmptyState when category list is empty', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQueryKeys.adminCategories(1, 20), {
      data: [],
      pagination: { page: 1, limit: 20, total_records: 0, total_pages: 1 },
    });

    const html = renderWithQueryClient(queryClient);
    expect(html).toContain('Chưa có phân loại sản phẩm');
  });
});
