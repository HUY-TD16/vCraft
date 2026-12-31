import { useQuery } from '@tanstack/react-query';
import { Store, RotateCcw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Select } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { cn } from '@/lib/cn';
import { formatVnd } from '@/lib/formatters';
import {
  listPublicCategories,
  listPublicProducts,
  listPublicWorkshops,
} from '../api/products.api';
import { catalogQueryKeys } from '../api/queryKeys';

const PAGE_LIMIT = 12;
const POSITIVE_ID_RE = /^[1-9][0-9]{0,18}$/;

function parsePositiveId(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return POSITIVE_ID_RE.test(trimmed) ? trimmed : undefined;
}

function parsePage(raw: string | null): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export default function CatalogListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryId = parsePositiveId(searchParams.get('category_id'));
  const workshopId = parsePositiveId(searchParams.get('workshop_id'));
  const page = parsePage(searchParams.get('page'));

  const filters = { categoryId, workshopId, page, limit: PAGE_LIMIT };

  const categoriesQuery = useQuery({
    queryKey: catalogQueryKeys.publicCategories(1, 100),
    queryFn: () => listPublicCategories(1, 100),
    staleTime: 5 * 60_000,
  });

  const workshopsQuery = useQuery({
    queryKey: catalogQueryKeys.publicWorkshops(1, 100),
    queryFn: () => listPublicWorkshops(1, 100),
    staleTime: 5 * 60_000,
  });

  const productsQuery = useQuery({
    queryKey: catalogQueryKeys.publicProducts(filters),
    queryFn: () => listPublicProducts(filters),
  });

  const updateParams = (next: {
    categoryId?: string;
    workshopId?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    if (next.categoryId) params.set('category_id', next.categoryId);
    if (next.workshopId) params.set('workshop_id', next.workshopId);
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearchParams(params);
  };

  const handleSelectCategory = (nextCategoryId?: string) => {
    updateParams({ categoryId: nextCategoryId, workshopId, page: 1 });
  };

  const handleSelectWorkshop = (nextWorkshopId: string) => {
    updateParams({
      categoryId,
      workshopId: nextWorkshopId || undefined,
      page: 1,
    });
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const categories = categoriesQuery.data?.data ?? [];
  const workshops = workshopsQuery.data?.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const pagination = productsQuery.data?.pagination;
  const hasFilters = Boolean(categoryId || workshopId);

  return (
    <div>
      <PageHeader
        title="Danh mục sản phẩm gốm"
        description="Khám phá các tác phẩm gốm Bát Tràng đã công bố từ những hộ sản xuất đang hoạt động, kèm lô truy xuất nguồn gốc QR."
        breadcrumbs={[
          { label: 'Trang chủ', to: '/' },
          { label: 'Sản phẩm gốm' },
        ]}
      />

      <section
        aria-label="Bộ lọc sản phẩm"
        className="mb-6 flex flex-col gap-4 rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo phân loại">
          <button
            type="button"
            aria-pressed={!categoryId}
            onClick={() => handleSelectCategory(undefined)}
            className={cn(
              'inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium transition-colors',
              !categoryId
                ? 'border-terracotta bg-terracotta text-porcelain shadow-xs'
                : 'border-brand-200 bg-porcelain text-charcoal hover:border-terracotta/40 hover:bg-brand-50',
            )}
          >
            Tất cả phân loại
          </button>

          {categories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectCategory(cat.id)}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium transition-colors',
                  active
                    ? 'border-terracotta bg-terracotta text-porcelain shadow-xs'
                    : 'border-brand-200 bg-porcelain text-charcoal hover:border-terracotta/40 hover:bg-brand-50',
                )}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-t border-brand-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <label
              htmlFor="catalog-workshop-filter"
              className="text-sm font-medium text-charcoal whitespace-nowrap"
            >
              Lọc theo xưởng gốm
            </label>
            <Select
              id="catalog-workshop-filter"
              value={workshopId ?? ''}
              onChange={(event) => handleSelectWorkshop(event.target.value)}
              className="sm:w-72"
            >
              <option value="">Tất cả xưởng đang hoạt động</option>
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            {pagination && !productsQuery.isPending && (
              <span className="text-xs text-muted">
                Hiển thị {products.length} / {pagination.total_records} sản phẩm
              </span>
            )}
            {hasFilters && (
              <Button variant="ghost" onClick={handleResetFilters}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Xóa bộ lọc</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {productsQuery.isPending && <LoadingSpinner label="Đang tải danh mục sản phẩm gốm..." />}

      {productsQuery.isError && (
        <ErrorState error={productsQuery.error} onRetry={() => void productsQuery.refetch()} />
      )}

      {!productsQuery.isPending && !productsQuery.isError && products.length === 0 && (
        <EmptyState
          title={hasFilters ? 'Không có sản phẩm khớp bộ lọc' : 'Chưa có sản phẩm nào được công bố'}
          description={
            hasFilters
              ? 'Thử chọn phân loại hoặc xưởng gốm khác để xem thêm sản phẩm Bát Tràng.'
              : 'Các hộ nghệ nhân đang cập nhật bộ sưu tập gốm mới.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={handleResetFilters}>
                Xem tất cả sản phẩm
              </Button>
            ) : undefined
          }
        />
      )}

      {!productsQuery.isPending && !productsQuery.isError && products.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <Link
                key={product.id}
                to={`/catalog/${product.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-terracotta/15 bg-surface shadow-xs transition-all hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              >
                <div className="aspect-square w-full overflow-hidden bg-brand-100">
                  <ProtectedImage
                    src={product.thumbnail_url}
                    alt={product.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-103"
                  />
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <span className="inline-flex w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-terracotta">
                    {product.category.name}
                  </span>

                  <h2 className="line-clamp-2 font-serif text-lg font-semibold text-charcoal group-hover:text-terracotta">
                    {product.name}
                  </h2>

                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <Store size={14} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{product.workshop.name}</span>
                  </p>

                  <div className="mt-auto border-t border-brand-100 pt-3">
                    <p className="text-base font-semibold text-cobalt">
                      {formatVnd(product.price)}
                    </p>
                    <p className="text-[11px] text-muted">Giá tham khảo tại xưởng</p>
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
              onPageChange={(nextPage) =>
                updateParams({ categoryId, workshopId, page: nextPage })
              }
            />
          )}
        </>
      )}
    </div>
  );
}
