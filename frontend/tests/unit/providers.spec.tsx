import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorBoundary } from '../../src/app/providers/ErrorBoundary';
import { ToastProvider, useToastContext } from '../../src/app/providers/ToastProvider';

describe('ErrorBoundary', () => {
  it('renders children when there is no error and sets error state on failure', () => {
    const html = renderToStaticMarkup(
      createElement(ErrorBoundary, null, createElement('p', null, 'Nội dung bình thường')),
    );
    expect(html).toContain('Nội dung bình thường');
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ hasError: true });
  });

  it('renders fallback UI when in error state', () => {
    const instance = new ErrorBoundary({ children: createElement('div') });
    instance.state = { hasError: true };
    const html = renderToStaticMarkup(createElement(() => instance.render()));
    expect(html).toContain('Đã xảy ra lỗi hiển thị');
    expect(html).toContain('Tải lại trang');
    expect(html).toContain('Về Trang chủ');
  });
});

describe('ToastProvider', () => {
  it('renders children with aria-live polite status region', () => {
    const html = renderToStaticMarkup(
      createElement(ToastProvider, null, createElement('main', null, 'Nội dung chính')),
    );
    expect(html).toContain('Nội dung chính');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it('throws when useToastContext is called outside ToastProvider', () => {
    function InvalidConsumer() {
      useToastContext();
      return null;
    }
    expect(() => renderToStaticMarkup(createElement(InvalidConsumer))).toThrow(
      'useToastContext must be used within ToastProvider',
    );
  });
});
