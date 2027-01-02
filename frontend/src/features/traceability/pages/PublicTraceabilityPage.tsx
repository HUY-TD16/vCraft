import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, CheckCircle2, Clock, Info, MapPin, Store } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN } from '@/lib/formatters';
import { traceabilityQueryKeys } from '../api/queryKeys';
import { getPublicTrace } from '../api/traceability.api';
import { ImageLightboxModal, type LightboxImage } from '../components/ImageLightboxModal';
import { toWorkshopPublicRoute } from '../schemas/traceability.schema';

const TRACE_PAGE_LIMIT = 20;

function parsePage(raw: string | null): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export default function PublicTraceabilityPage() {
  const { batchCode = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

  const traceQuery = useQuery({
    queryKey: traceabilityQueryKeys.publicTrace(batchCode, page, TRACE_PAGE_LIMIT),
    queryFn: () => getPublicTrace(batchCode, page, TRACE_PAGE_LIMIT),
    enabled: Boolean(batchCode),
  });

  if (traceQuery.isPending) {
    return <LoadingSpinner label="Đang tải nhật ký truy xuất nguồn gốc..." />;
  }

  if (traceQuery.isError) {
    if (traceQuery.error instanceof ApiError && traceQuery.error.status === 404) {
      return (
        <section className="mx-auto max-w-lg rounded-2xl border border-brand-200 bg-surface p-8 text-center shadow-xs">
          <p className="font-mono text-sm font-semibold text-terracotta">404</p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-charcoal">
            Không tìm thấy thông tin truy xuất lô gốm
          </h1>
          <p className="mt-2 text-sm text-muted">
            Mã QR không tồn tại hoặc lô sản xuất này chưa được hộ nghệ nhân công bố công khai.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/catalog"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-terracotta px-5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Khám phá sản phẩm gốm</span>
            </Link>
          </div>
        </section>
      );
    }

    return <ErrorState error={traceQuery.error} onRetry={() => void traceQuery.refetch()} />;
  }

  const trace = traceQuery.data?.data;
  if (!trace) return null;

  const workshopRoute = trace.workshop.is_profile_available
    ? toWorkshopPublicRoute(trace.workshop.profile_url)
    : null;
  const entries = trace.journal_entries;
  const pagination = trace.journal_pagination;

  const handlePageChange = (nextPage: number) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    setSearchParams(params);
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <section className="rounded-2xl border border-terracotta/20 bg-surface p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>Đã công bố truy xuất nguồn gốc</span>
          </span>
          <span className="font-mono text-xs text-muted">Mã QR: {batchCode}</span>
        </div>

        <h1 className="mt-3 font-serif text-2xl font-bold text-charcoal sm:text-3xl">
          {trace.batch_name}
        </h1>

        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-brand-100 pt-4 text-sm sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <Store size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-terracotta" />
            <div>
              <dt className="text-xs text-muted">Hộ sản xuất</dt>
              <dd className="font-medium text-charcoal">{trace.workshop.name}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-terracotta" />
            <div>
              <dt className="text-xs text-muted">Ngày công bố</dt>
              <dd className="font-medium text-charcoal">{formatDateTimeVN(trace.published_at)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Clock size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-terracotta" />
            <div>
              <dt className="text-xs text-muted">Cập nhật gần nhất</dt>
              <dd className="font-medium text-charcoal">{formatDateTimeVN(trace.updated_at)}</dd>
            </div>
          </div>
        </dl>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-brand-200 bg-porcelain p-3.5 text-xs text-charcoal/85">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-cobalt" />
          <p>{trace.disclaimer}</p>
        </div>
      </section>

      <section aria-labelledby="timeline-heading">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 id="timeline-heading" className="font-serif text-xl font-semibold text-charcoal">
            Dòng thời gian công đoạn sản xuất
          </h2>
          <span className="text-xs text-muted">{pagination.total_records} mốc ghi nhận</span>
        </div>

        {entries.length === 0 ? (
          <EmptyState
            title="Chưa có mốc công đoạn nào ở trang này"
            description="Vui lòng quay lại trang đầu để xem nhật ký sản xuất của lô gốm."
          />
        ) : (
          <>
            <ol className="relative flex flex-col gap-5 border-l-2 border-terracotta/30 pl-5 sm:pl-7">
              {entries.map((entry, idx) => {
                const stepNumber = (pagination.page - 1) * pagination.limit + idx + 1;
                return (
                  <li key={entry.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[31px] top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 border-terracotta bg-surface font-mono text-xs font-bold text-terracotta sm:-left-[39px]"
                    >
                      {stepNumber}
                    </span>

                    <Card className="flex flex-col gap-3">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                        <h3 className="font-serif text-lg font-semibold text-charcoal">
                          {entry.stage}
                        </h3>
                        <time
                          dateTime={entry.performed_at}
                          className="font-mono text-xs text-muted"
                        >
                          {formatDateTimeVN(entry.performed_at)}
                        </time>
                      </div>

                      {entry.notes && (
                        <p className="text-sm leading-relaxed whitespace-pre-line text-charcoal/90">
                          {entry.notes}
                        </p>
                      )}

                      {entry.images.length > 0 && (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                          {entry.images.map((image, imgIdx) => (
                            <button
                              key={image.id}
                              type="button"
                              aria-label={`Phóng to ảnh ${imgIdx + 1} của công đoạn ${entry.stage}`}
                              onClick={() =>
                                setLightboxImage({
                                  url: image.display_url,
                                  alt: `${entry.stage} — ảnh minh chứng ${imgIdx + 1}`,
                                  caption: `${entry.stage} • ${formatDateTimeVN(entry.performed_at)}`,
                                })
                              }
                              className="min-h-[44px] overflow-hidden rounded-xl border border-brand-200 bg-brand-100 transition-transform hover:scale-[1.01] hover:border-terracotta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
                            >
                              <ProtectedImage
                                src={image.thumbnail_url}
                                alt={`${entry.stage} minh chứng ${imgIdx + 1}`}
                                className="aspect-square h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ol>

            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </section>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-terracotta"
          >
            <Store size={20} />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">
              Thông tin hộ sản xuất
            </p>
            <p className="mt-0.5 font-serif text-lg font-semibold text-charcoal">
              {trace.workshop.name}
            </p>
            {!workshopRoute && (
              <p className="mt-0.5 text-xs text-muted">
                Hồ sơ công khai của hộ hiện không khả dụng; nhật ký lô gốm đã công bố vẫn được lưu
                trữ minh bạch.
              </p>
            )}
          </div>
        </div>

        {workshopRoute && (
          <div className="flex flex-wrap gap-2">
            <Link
              to={workshopRoute}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-terracotta px-4 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
            >
              <Store size={15} aria-hidden="true" />
              <span>Xem hồ sơ xưởng</span>
            </Link>
            <Link
              to="/map"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-cobalt bg-surface px-4 text-sm font-medium text-cobalt hover:bg-blue-50"
            >
              <MapPin size={15} aria-hidden="true" />
              <span>Xem trên bản đồ</span>
            </Link>
          </div>
        )}
      </Card>

      <ImageLightboxModal image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
}
