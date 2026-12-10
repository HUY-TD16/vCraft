import { Component, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex min-h-screen items-center justify-center bg-porcelain px-4 text-charcoal"
      >
        <div className="w-full max-w-md rounded-xl border border-brand-200 bg-surface p-6 text-center shadow-sm">
          <h1 className="font-serif text-2xl font-semibold text-charcoal">
            Đã xảy ra lỗi hiển thị
          </h1>
          <p className="mt-2 text-sm text-muted">
            Một thành phần trên trang gặp sự cố bất ngờ. Vui lòng tải lại trang hoặc quay về Trang chủ.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-porcelain shadow-sm hover:bg-terracotta-hover"
            >
              Tải lại trang
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="min-h-[44px] rounded-lg border border-cobalt bg-surface px-5 py-2.5 text-sm font-medium text-cobalt hover:bg-brand-50"
            >
              Về Trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }
}
