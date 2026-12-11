import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from '../../src/components/ui/Button';
import {
  AllocationBadge,
  QuoteBadge,
  QuoteRequestBadge,
  WorkshopVisitorBadge,
} from '../../src/components/ui/StateBadge';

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
