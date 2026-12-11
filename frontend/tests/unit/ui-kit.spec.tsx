import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { FormField, findFieldError } from '../../src/components/ui/FormField';
import { Input, Select, Textarea } from '../../src/components/ui/Input';
import { Pagination } from '../../src/components/ui/Pagination';
import {
  AllocationBadge,
  QuoteBadge,
  QuoteRequestBadge,
  WorkshopVisitorBadge,
} from '../../src/components/ui/StateBadge';
import { Table } from '../../src/components/ui/Table';
import { Tabs } from '../../src/components/ui/Tabs';

describe('Button', () => {
  it('renders variants with 44px minimum touch target and disables on isLoading', () => {
    const primaryHtml = renderToStaticMarkup(createElement(Button, null, 'Gửi báo giá'));
    expect(primaryHtml).toContain('bg-terracotta');
    expect(primaryHtml).toContain('min-h-[44px]');
    expect(primaryHtml).toContain('Gửi báo giá');

    const loadingHtml = renderToStaticMarkup(
      createElement(Button, { variant: 'destructive', isLoading: true }, 'Hủy đơn'),
    );
    expect(loadingHtml).toContain('border-kiln-red');
    expect(loadingHtml).toContain('disabled=""');
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('Đang xử lý giao dịch...');
  });
});

describe('StateBadge', () => {
  it('renders QuoteRequestBadge with optional biddingClosed sub-label', () => {
    expect(
      renderToStaticMarkup(
        createElement(QuoteRequestBadge, { status: 'artisans_bidding', biddingClosed: true }),
      ),
    ).toContain('Các hộ đang chào giá • Đã đóng nhận giá');

    expect(
      renderToStaticMarkup(createElement(QuoteRequestBadge, { status: 'delivered' })),
    ).toContain('Đã xác nhận nhận đủ');
  });

  it('renders AllocationBadge, QuoteBadge and WorkshopVisitorBadge', () => {
    expect(
      renderToStaticMarkup(createElement(AllocationBadge, { status: 'handed_over' })),
    ).toContain('Đã ghi nhận bàn giao');

    const expiredQuote = renderToStaticMarkup(createElement(QuoteBadge, { status: 'expired' }));
    expect(expiredQuote).toContain('Đã hết hạn chấp nhận');
    expect(expiredQuote).toContain('line-through');

    expect(
      renderToStaticMarkup(createElement(WorkshopVisitorBadge, { acceptingVisitors: true })),
    ).toContain('Đang mở cửa đón khách');
    expect(
      renderToStaticMarkup(createElement(WorkshopVisitorBadge, { acceptingVisitors: false })),
    ).toContain('Tạm đóng cửa');
  });
});

describe('Form & Data Primitives', () => {
  it('renders FormField with error from JSON Pointer and Input/Textarea/Select', () => {
    const error = findFieldError(
      [{ field: '/name', message: 'Tên phân loại đã tồn tại.' }],
      'name',
    );
    expect(error).toBe('Tên phân loại đã tồn tại.');

    const html = renderToStaticMarkup(
      createElement(
        Card,
        null,
        createElement(
          FormField,
          { label: 'Tên phân loại', htmlFor: 'cat-name', required: true, error },
          createElement(Input, { id: 'cat-name', hasError: true }),
        ),
        createElement(Textarea, { name: 'note' }),
        createElement(Select, { name: 'status' }, createElement('option', { value: '1' }, 'Mở')),
      ),
    );
    expect(html).toContain('Tên phân loại đã tồn tại.');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('<textarea');
    expect(html).toContain('<select');
  });

  it('renders Table, Tabs and Pagination with boundary disabled states', () => {
    const tableHtml = renderToStaticMarkup(
      createElement(Table<{ id: string; name: string }>, {
        columns: [{ key: 'name', header: 'Tên', render: (row) => row.name }],
        data: [{ id: '1', name: 'Ấm chén' }],
        rowKey: (row) => row.id,
      }),
    );
    expect(tableHtml).toContain('Ấm chén');

    const tabsHtml = renderToStaticMarkup(
      createElement(Tabs, {
        items: [
          { value: 'all', label: 'Tất cả' },
          { value: 'active', label: 'Đang mở' },
        ],
        value: 'all',
        onChange: () => {},
      }),
    );
    expect(tabsHtml).toContain('aria-selected="true"');

    expect(
      renderToStaticMarkup(
        createElement(Pagination, { page: 1, totalPages: 1, onPageChange: () => {} }),
      ),
    ).toBe('');

    const paginationHtml = renderToStaticMarkup(
      createElement(Pagination, {
        page: 1,
        totalPages: 3,
        totalRecords: 52,
        onPageChange: () => {},
      }),
    );
    expect(paginationHtml).toContain('(52 mục)');
    expect(paginationHtml).toContain('disabled=""');
  });
});
