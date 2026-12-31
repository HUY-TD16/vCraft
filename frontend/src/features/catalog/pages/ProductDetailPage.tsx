import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, QrCode, ShoppingBag, Store } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatVnd } from '@/lib/formatters';
import { getPublicProduct } from '../api/products.api';
import { catalogQueryKeys } from '../api/queryKeys';
import { extractQrTokenFromTraceUrl } from '../schemas/product.schema';

export default function ProductDetailPage() {
  const { id = '' } = useParams();
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [id]);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: catalogQueryKeys.publicProduct(id),
    queryFn: () => getPublicProduct(id),
    enabled: Boolean(id),
  });

  if (isPending) {
    return <LoadingSpinner label="Đang tải thông tin sản phẩm..." />;
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <section className="mx-auto max-w-lg rounded-2xl border border-brand-200 bg-surface p-8 text-center shadow-xs">
          <p className="font-mono text-sm font-semibold text-terracotta">404</p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-charcoal">
            Không tìm thấy sản phẩm
          </h1>
          <p className="mt-2 text-sm text-muted">
            Sản phẩm không tồn tại, đang tạm ẩn hoặc thuộc hộ sản xuất chưa công khai.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              to="/catalog"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Quay về danh mục sản phẩm</span>
            </Link>
          </div>
        </section>
      );
    }

    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const product = data?.data;
  if (!product) {
    return null;
  }

  const activeImage = product.images[selectedIndex] ?? product.images[0];
  const qrToken = extractQrTokenFromTraceUrl(product.batch.trace_url);
  const tracePageHref = qrToken ? `/traceability/${encodeURIComponent(qrToken)}` : null;

  return (
    <div>
      <PageHeader
        title={product.name}
        breadcrumbs={[
          { label: 'Trang chủ', to: '/' },
          { label: 'Sản phẩm gốm', to: '/catalog' },
          { label: product.category.name, to: `/catalog?category_id=${product.category.id}` },
          { label: product.name },
        ]}
        actions={
          <Link
            to="/catalog"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-brand-300 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-brand-50"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Quay lại danh mục</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-terracotta/15 bg-brand-100 shadow-xs">
            {activeImage ? (
              <ProtectedImage
                src={activeImage.display_url}
                alt={`${product.name} — ảnh ${selectedIndex + 1}`}
                className="aspect-[4/3] w-full object-contain bg-surface"
              />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-sm text-muted">
                Chưa có ảnh hiển thị
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div
              role="list"
              aria-label="Danh sách ảnh sản phẩm"
              className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-5"
            >
              {product.images.map((image, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={image.id}
                    type="button"
                    role="listitem"
                    aria-label={`Xem ảnh ${idx + 1}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedIndex(idx)}
                    className={cn(
                      'min-h-[44px] overflow-hidden rounded-xl border bg-brand-100 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta',
                      isSelected
                        ? 'border-terracotta ring-2 ring-terracotta/40'
                        : 'border-brand-200 opacity-80 hover:opacity-100',
                    )}
                  >
                    <ProtectedImage
                      src={image.thumbnail_url}
                      alt={`${product.name} thu nhỏ ${idx + 1}`}
                      className="aspect-square h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/catalog?category_id=${product.category.id}`}
                className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-terracotta hover:bg-brand-100"
              >
                {product.category.name}
              </Link>
            </div>

            <div>
              <p className="text-xs font-medium tracking-wide text-muted uppercase">
                Giá tham khảo tại xưởng
              </p>
              <p className="mt-1 font-serif text-3xl font-bold text-cobalt">
                {formatVnd(product.price)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Giá thực tế đơn mua sỉ được các hộ báo giá theo số lượng, quy cách và thời hạn giao
                hàng.
              </p>
            </div>

            <div className="border-t border-brand-100 pt-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                Hộ sản xuất Bát Tràng
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-medium text-charcoal">
                  <Store size={18} aria-hidden="true" className="text-terracotta" />
                  <span>{product.workshop.name}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/workshops/${product.workshop.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-cobalt px-3.5 text-xs font-medium text-cobalt hover:bg-blue-50"
                  >
                    Xem hồ sơ xưởng
                  </Link>
                  <Link
                    to={`/catalog?workshop_id=${product.workshop.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-brand-300 px-3.5 text-xs font-medium text-charcoal hover:bg-brand-50"
                  >
                    Sản phẩm cùng xưởng
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-celadon/30 bg-emerald-50/50 p-4">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-celadon/15 text-celadon"
                >
                  <QrCode size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold tracking-wide text-celadon uppercase">
                    Lô sản xuất &amp; Truy xuất nguồn gốc
                  </p>
                  <p className="mt-0.5 font-medium text-charcoal">{product.batch.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    Xem dòng thời gian công đoạn và ảnh minh chứng hiện trường do hộ sản xuất công
                    bố.
                  </p>
                  {tracePageHref && (
                    <Link
                      to={tracePageHref}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-celadon px-4 text-sm font-medium text-porcelain hover:opacity-90"
                    >
                      <QrCode size={16} aria-hidden="true" />
                      <span>Xem nhật ký truy xuất QR</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <Link
              to="/buyer/requests/new"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-porcelain shadow-sm hover:bg-terracotta-hover"
            >
              <ShoppingBag size={16} aria-hidden="true" />
              <span>Gửi yêu cầu báo giá mua sỉ</span>
            </Link>
          </Card>

          <Card>
            <h2 className="font-serif text-lg font-semibold text-charcoal">
              Mô tả &amp; quy cách sản phẩm
            </h2>
            {product.description ? (
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-charcoal/90">
                {product.description}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Xưởng chưa cập nhật mô tả chi tiết cho sản phẩm này.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
