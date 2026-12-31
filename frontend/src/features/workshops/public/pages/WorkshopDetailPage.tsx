import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  ChevronRight,
  ExternalLink,
  MapPin,
  Package,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { WorkshopVisitorBadge } from '@/components/ui/StateBadge';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { getPublicWorkshopDetail } from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';

export default function WorkshopDetailPage() {
  const { id = '' } = useParams();
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: workshopsQueryKeys.publicDetail(id),
    queryFn: () => getPublicWorkshopDetail(id),
    enabled: Boolean(id),
  });

  const isNotFound =
    !id ||
    (error instanceof ApiError &&
      (error.status === 404 || error.code === 'RESOURCE_NOT_FOUND'));

  if (isPending && id) {
    return <LoadingSpinner label="Đang tải hồ sơ xưởng gốm..." />;
  }

  if (isNotFound) {
    return (
      <div className="py-10">
        <EmptyState
          title="Không tìm thấy hồ sơ xưởng gốm"
          description="Xưởng gốm có thể đang tạm ngừng hoạt động, chưa hoàn thiện hồ sơ công khai hoặc đường dẫn không tồn tại."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/workshops">
                <Button variant="secondary">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Danh sách xưởng
                </Button>
              </Link>
              <Link to="/map">
                <Button>Mở bản đồ làng nghề</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const workshop = data.data;
  const images = workshop.images;
  const activeImage = images[activeImageIndex] ?? images[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Đường dẫn"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted"
        >
          <Link to="/" className="transition-colors hover:text-terracotta">
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted/60" aria-hidden="true" />
          <Link to="/workshops" className="transition-colors hover:text-terracotta">
            Khám phá xưởng gốm
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted/60" aria-hidden="true" />
          <span className="font-medium text-charcoal">{workshop.name}</span>
        </nav>

        <Link to="/workshops">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Danh sách xưởng
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-8">
          <section className="overflow-hidden rounded-3xl border border-terracotta/15 bg-surface shadow-xs">
            <div className="aspect-[16/10] w-full overflow-hidden bg-brand-100">
              {activeImage ? (
                <ProtectedImage
                  src={activeImage.display_url}
                  alt={workshop.name}
                  className="h-full w-full object-cover"
                />
              ) : workshop.avatar_url ? (
                <ProtectedImage
                  src={workshop.avatar_url}
                  alt={workshop.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
                  <Store className="h-10 w-10 text-terracotta/50" aria-hidden="true" />
                  <span className="text-sm">Không gian xưởng gốm Bát Tràng</span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto border-t border-terracotta/10 bg-porcelain p-3.5">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    aria-label={`Xem ảnh xưởng ${idx + 1}`}
                    onClick={() => setActiveImageIndex(idx)}
                    className={cn(
                      'h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all',
                      idx === activeImageIndex
                        ? 'border-terracotta shadow-xs'
                        : 'border-transparent opacity-70 hover:opacity-100',
                    )}
                  >
                    <ProtectedImage
                      src={img.thumbnail_url}
                      alt={`${workshop.name} - ảnh ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-terracotta/15 bg-surface p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
              <span className="font-mono text-xs text-muted">Hộ xưởng #{workshop.id}</span>
            </div>

            <h1 className="mt-4 font-serif text-2xl font-semibold text-charcoal sm:text-4xl">
              {workshop.name}
            </h1>

            <p className="mt-3 flex items-start gap-2 text-sm text-muted">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" />
              <span>{workshop.address}</span>
            </p>

            <div className="mt-6 border-t border-terracotta/15 pt-6">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Câu chuyện gia đình làm nghề
              </h2>
              <p className="mt-3 whitespace-pre-line text-base leading-[1.85] text-charcoal/90">
                {workshop.story}
              </p>
            </div>
          </section>

          {workshop.certificates.length > 0 && (
            <section className="rounded-3xl border border-terracotta/15 bg-surface p-6 shadow-xs sm:p-8">
              <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-charcoal">
                <Award className="h-5 w-5 text-ochre" aria-hidden="true" />
                Chứng nhận &amp; giải thưởng nghề ({workshop.certificates.length})
              </h2>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {workshop.certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="overflow-hidden rounded-2xl border border-terracotta/15 bg-porcelain"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-brand-100">
                      <ProtectedImage
                        src={cert.image.display_url}
                        alt={cert.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="p-3.5 text-sm font-medium text-charcoal">{cert.name}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-2xl border border-terracotta/15 bg-surface p-5 shadow-xs">
            <h2 className="font-serif text-base font-semibold text-charcoal">
              Thông tin tham quan
            </h2>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-terracotta/10 pb-2.5">
                <dt className="text-muted">Đón khách</dt>
                <dd>
                  <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                </dd>
              </div>
              <div className="border-b border-terracotta/10 pb-2.5">
                <dt className="text-muted">Địa chỉ xưởng</dt>
                <dd className="mt-1 font-medium text-charcoal">{workshop.address}</dd>
              </div>
              {workshop.latitude !== null && workshop.longitude !== null && (
                <div>
                  <dt className="text-muted">Tọa độ GPS</dt>
                  <dd className="mt-1 font-mono text-xs text-charcoal">
                    {workshop.latitude.toFixed(5)}, {workshop.longitude.toFixed(5)}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-5 flex flex-col gap-2">
              <Link to={`/map?workshop=${workshop.id}`}>
                <Button variant="secondary" className="w-full">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Xem vị trí trên bản đồ
                </Button>
              </Link>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  workshop.latitude !== null && workshop.longitude !== null
                    ? `${workshop.latitude},${workshop.longitude}`
                    : workshop.address || 'Làng gốm Bát Tràng, Gia Lâm, Hà Nội',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-terracotta/25 bg-porcelain px-4 text-sm font-medium text-charcoal transition-colors hover:bg-brand-50"
              >
                <ExternalLink className="h-4 w-4 text-terracotta" aria-hidden="true" />
                Mở chỉ đường trên Google Maps
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-gold-warm/25 bg-navy-marble p-5 text-porcelain shadow-xs">
            <h2 className="font-serif text-base font-semibold text-gold-warm">
              Đặt sản xuất gốm mua sỉ
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-porcelain/75">
              Khám phá danh mục mẫu gốm Bát Tràng hoặc gửi yêu cầu báo giá trực tiếp tới các hộ
              nghệ nhân đạt chuẩn.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/catalog"
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-porcelain/15 bg-porcelain/10 px-4 text-sm font-medium text-porcelain transition-colors hover:bg-porcelain/20"
              >
                <span className="inline-flex items-center gap-2">
                  <Package className="h-4 w-4 text-gold-warm" aria-hidden="true" />
                  Xem danh mục sản phẩm
                </span>
                <ChevronRight className="h-4 w-4 text-porcelain/60" aria-hidden="true" />
              </Link>
              <Link
                to="/buyer/requests/new"
                className="flex min-h-[44px] items-center justify-center rounded-xl bg-terracotta-accent px-4 text-sm font-medium text-porcelain transition-colors hover:bg-terracotta"
              >
                Tạo yêu cầu báo giá sỉ
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
