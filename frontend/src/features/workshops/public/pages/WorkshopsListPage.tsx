import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronRight, Compass, MapPin, Search, Store, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { WorkshopVisitorBadge } from '@/components/ui/StateBadge';
import { cn } from '@/lib/cn';
import { listPublicWorkshops } from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';

const PAGE_LIMIT = 12;

export default function WorkshopsListPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);

  const queryParams = {
    page,
    limit: PAGE_LIMIT,
    search: searchTerm || undefined,
    accepting_visitors: onlyOpen ? true : undefined,
  };

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: workshopsQueryKeys.publicList(queryParams),
    queryFn: () => listPublicWorkshops(queryParams),
  });

  const workshops = data?.data ?? [];
  const pagination = data?.pagination;

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSearchTerm(searchInput.trim());
    setPage(1);
  };

  const clearSearch = () => {
    setSearchInput('');
    setSearchTerm('');
    setPage(1);
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-gold-warm/20 bg-navy-marble px-6 py-8 text-porcelain shadow-lg sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-terracotta-accent/20 blur-3xl"
        />
        <div className="relative grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <nav
              aria-label="Đường dẫn"
              className="mb-4 flex items-center gap-1.5 text-xs text-porcelain/70"
            >
              <Link to="/" className="transition-colors hover:text-gold-warm">
                Trang chủ
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-porcelain/45" aria-hidden="true" />
              <span className="font-medium text-gold-warm">Khám phá xưởng gốm</span>
            </nav>

            <div className="inline-flex items-center gap-2 rounded-full border border-gold-warm/30 bg-porcelain/10 px-3.5 py-1 text-xs font-medium tracking-wider text-gold-warm uppercase">
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hộ nghệ nhân Bát Tràng xác thực</span>
            </div>

            <h1 className="mt-4 font-serif text-3xl font-semibold text-porcelain sm:text-4xl">
              Khám phá xưởng gốm Bát Tràng
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-porcelain/80 sm:text-base">
              Tìm hiểu câu chuyện làm nghề, chứng nhận nghệ nhân và trạng thái đón khách tham quan
              của các hộ sản xuất đạt chuẩn trên hệ thống vCraft.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
            <Link
              to="/map"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-terracotta-accent px-5 text-sm font-medium text-porcelain shadow-xs transition-colors hover:bg-terracotta"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Mở bản đồ làng nghề
            </Link>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={!onlyOpen}
            onClick={() => {
              setOnlyOpen(false);
              setPage(1);
            }}
            className={cn(
              'min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors',
              !onlyOpen
                ? 'border-terracotta bg-terracotta text-porcelain shadow-xs'
                : 'border-terracotta/20 bg-surface text-charcoal/85 hover:bg-brand-50',
            )}
          >
            Tất cả xưởng ({pagination ? pagination.total_records : '—'})
          </button>
          <button
            type="button"
            aria-pressed={onlyOpen}
            onClick={() => {
              setOnlyOpen(true);
              setPage(1);
            }}
            className={cn(
              'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
              onlyOpen
                ? 'border-celadon bg-celadon text-porcelain shadow-xs'
                : 'border-terracotta/20 bg-surface text-charcoal/85 hover:bg-brand-50',
            )}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Đang mở cửa đón khách
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              aria-label="Tìm kiếm xưởng gốm"
              placeholder="Tìm tên xưởng, địa chỉ..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pr-9 pl-10"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={clearSearch}
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-brand-100 hover:text-charcoal"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <Button type="submit" variant="secondary">
            Tìm
          </Button>
        </form>
      </div>

      {isPending && <LoadingSpinner label="Đang tải danh sách xưởng gốm..." />}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isPending && !isError && workshops.length === 0 && (
        <EmptyState
          title="Chưa có xưởng gốm phù hợp"
          description={
            onlyOpen || searchTerm
              ? 'Thử bỏ bộ lọc hoặc tìm kiếm với từ khóa khác.'
              : 'Hiện chưa có hồ sơ xưởng công khai trên hệ thống.'
          }
          action={
            onlyOpen || searchTerm ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setOnlyOpen(false);
                  clearSearch();
                }}
              >
                Xem tất cả xưởng
              </Button>
            ) : undefined
          }
        />
      )}

      {!isPending && !isError && workshops.length > 0 && (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {workshops.map((workshop) => (
              <Link
                key={workshop.id}
                to={`/workshops/${workshop.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-terracotta/15 bg-surface shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-100">
                  {workshop.avatar_url ? (
                    <ProtectedImage
                      src={workshop.avatar_url}
                      alt={workshop.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-brand-50 text-muted">
                      <Store className="h-8 w-8 text-terracotta/50" aria-hidden="true" />
                      <span className="text-xs">Xưởng gốm Bát Tràng</span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3">
                    <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-serif text-lg font-semibold leading-snug text-charcoal transition-colors group-hover:text-terracotta">
                    {workshop.name}
                  </h2>

                  <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-terracotta/70"
                      aria-hidden="true"
                    />
                    <span className="line-clamp-2">
                      {workshop.address || 'Làng gốm Bát Tràng, Gia Lâm, Hà Nội'}
                    </span>
                  </p>

                  <div className="mt-auto flex items-center justify-between border-t border-terracotta/10 pt-4 text-xs">
                    <span className="font-mono text-muted">
                      {workshop.latitude !== null ? 'Có tọa độ bản đồ' : 'Hồ sơ công khai'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-terracotta">
                      Xem hồ sơ
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
