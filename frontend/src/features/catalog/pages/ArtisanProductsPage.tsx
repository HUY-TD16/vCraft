import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input, Select } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN, formatVnd } from '@/lib/formatters';
import {
  changeArtisanProductStatus,
  deleteArtisanProduct,
  listArtisanBatchesForCatalog,
  listArtisanProducts,
  listPublicCategories,
} from '../api/products.api';
import { catalogQueryKeys } from '../api/queryKeys';
import { ArtisanProductFormModal } from '../components/ArtisanProductFormModal';
import { ProductStatusBadge } from '../components/ProductStatusBadge';
import type { OwnProduct, ProductStatus } from '../types/product.types';

const PAGE_LIMIT = 20;

type StatusTabValue = 'all' | ProductStatus;

const STATUS_TABS: readonly TabItem<StatusTabValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'draft', label: 'Nháp' },
  { value: 'published', label: 'Đã công bố' },
  { value: 'hidden', label: 'Đã ẩn' },
];

export default function ArtisanProductsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const [statusTab, setStatusTab] = useState<StatusTabValue>('all');
  const [categoryId, setCategoryId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OwnProduct | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    readonly product: OwnProduct;
    readonly nextStatus: 'published' | 'hidden';
  } | null>(null);
  const [deleting, setDeleting] = useState<OwnProduct | null>(null);

  const filters = {
    status: statusTab === 'all' ? undefined : statusTab,
    categoryId: categoryId || undefined,
    batchId: batchId || undefined,
    search: searchQuery || undefined,
    page,
    limit: PAGE_LIMIT,
  };

  const productsQuery = useQuery({
    queryKey: catalogQueryKeys.artisanProducts(filters),
    queryFn: () => listArtisanProducts(filters),
  });

  const categoriesQuery = useQuery({
    queryKey: catalogQueryKeys.publicCategories(1, 100),
    queryFn: () => listPublicCategories(1, 100),
    staleTime: 5 * 60_000,
  });

  const batchesQuery = useQuery({
    queryKey: catalogQueryKeys.artisanBatches(),
    queryFn: () => listArtisanBatchesForCatalog(),
    staleTime: 60_000,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { readonly id: string; readonly status: 'published' | 'hidden' }) =>
      changeArtisanProductStatus(id, status),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.all });
      showToast(
        variables.status === 'published'
          ? 'Đã công bố sản phẩm lên danh mục.'
          : 'Đã ẩn sản phẩm khỏi danh mục công khai.',
        'success',
      );
      setStatusTarget(null);
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái sản phẩm.',
        'error',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteArtisanProduct(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.all });
      showToast('Đã xóa sản phẩm nháp.', 'success');
      setDeleting(null);
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể xóa sản phẩm nháp.',
        'error',
      );
    },
  });

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearchQuery(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setStatusTab('all');
    setCategoryId('');
    setBatchId('');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product: OwnProduct) => {
    setEditing(product);
    setFormOpen(true);
  };

  const requestPublish = (product: OwnProduct) => {
    if (product.images.length === 0) {
      showToast('Cần tải lên tối thiểu 1 ảnh trước khi công bố sản phẩm.', 'warning');
      return;
    }
    if (product.batch.trace_url === null) {
      showToast(
        'Lô sản xuất gắn kèm đang là nháp. Hãy công bố lô trước khi công bố sản phẩm.',
        'warning',
      );
      return;
    }
    setStatusTarget({ product, nextStatus: 'published' });
  };

  const categories = categoriesQuery.data?.data ?? [];
  const batches = batchesQuery.data?.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const pagination = productsQuery.data?.pagination;
  const hasFilters = Boolean(statusTab !== 'all' || categoryId || batchId || searchQuery);

  const columns: readonly TableColumn<OwnProduct>[] = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-brand-200 bg-brand-100">
            {row.images[0] ? (
              <ProtectedImage
                src={row.images[0].thumbnail_url}
                alt={row.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] text-muted">
                Chưa có
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-charcoal">{row.name}</p>
            <p className="text-xs text-muted">
              {row.category.name} &bull; {row.images.length} ảnh
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      header: 'Lô sản xuất',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <Link
            to={`/artisan/batches/${row.batch.id}/stages`}
            className="text-sm font-medium text-cobalt hover:underline"
          >
            {row.batch.name}
          </Link>
          <span className="text-xs text-muted">
            {row.batch.trace_url ? 'Lô đã công bố' : 'Lô còn nháp'}
          </span>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Giá tham khảo',
      render: (row) => (
        <span className="font-medium whitespace-nowrap text-charcoal">
          {formatVnd(row.price)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <ProductStatusBadge status={row.status} className="w-fit" />
          <span className="text-[11px] text-muted">
            Cập nhật: {formatDateTimeVN(row.updated_at)}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => openEdit(row)}>
            Sửa
          </Button>
          {row.status === 'published' ? (
            <Button
              variant="ghost"
              onClick={() => setStatusTarget({ product: row, nextStatus: 'hidden' })}
            >
              <EyeOff size={15} aria-hidden="true" />
              <span>Ẩn</span>
            </Button>
          ) : (
            <Button variant="primary" onClick={() => requestPublish(row)}>
              <Eye size={15} aria-hidden="true" />
              <span>Công bố</span>
            </Button>
          )}
          {row.status === 'draft' && (
            <Button variant="destructive" onClick={() => setDeleting(row)}>
              <Trash2 size={15} aria-hidden="true" />
              <span>Xóa</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý sản phẩm xưởng"
        description="Soạn, gắn lô truy xuất, tải ảnh và công bố các dòng sản phẩm gốm đại diện của hộ sản xuất."
        breadcrumbs={[
          { label: 'Tổng quan xưởng', to: '/artisan/dashboard' },
          { label: 'Sản phẩm' },
        ]}
        actions={
          <Button onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            <span>Thêm sản phẩm</span>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs">
        <Tabs
          items={STATUS_TABS}
          value={statusTab}
          onChange={(nextStatus) => {
            setStatusTab(nextStatus);
            setPage(1);
          }}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <form onSubmit={handleSearchSubmit} className="flex gap-2 md:col-span-5">
            <Input
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo tên sản phẩm..."
              aria-label="Tìm sản phẩm của xưởng"
            />
            <Button type="submit" variant="secondary" className="shrink-0">
              <Search size={16} aria-hidden="true" />
              <span>Tìm</span>
            </Button>
          </form>

          <div className="md:col-span-3">
            <Select
              aria-label="Lọc theo phân loại"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả phân loại</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Lọc theo lô sản xuất"
              value={batchId}
              onChange={(event) => {
                setBatchId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả lô sản xuất</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center justify-end md:col-span-1">
            {hasFilters && (
              <Button variant="ghost" onClick={handleResetFilters} aria-label="Xóa bộ lọc">
                <RotateCcw size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {productsQuery.isPending && <LoadingSpinner label="Đang tải danh sách sản phẩm của xưởng..." />}

      {productsQuery.isError && (
        <ErrorState error={productsQuery.error} onRetry={() => void productsQuery.refetch()} />
      )}

      {!productsQuery.isPending && !productsQuery.isError && products.length === 0 && (
        <EmptyState
          title={hasFilters ? 'Không có sản phẩm khớp bộ lọc' : 'Xưởng chưa có sản phẩm nào'}
          description={
            hasFilters
              ? 'Thử thay đổi bộ lọc trạng thái, phân loại hoặc từ khóa tìm kiếm.'
              : 'Tạo sản phẩm đầu tiên, gắn với lô gốm đã công bố để xuất hiện trên danh mục và nhận yêu cầu mua sỉ.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={handleResetFilters}>
                Xóa bộ lọc
              </Button>
            ) : (
              <Button onClick={openCreate}>
                <Plus size={16} aria-hidden="true" />
                <span>Thêm sản phẩm</span>
              </Button>
            )
          }
        />
      )}

      {!productsQuery.isPending && !productsQuery.isError && products.length > 0 && (
        <>
          <Table columns={columns} data={products} rowKey={(row) => row.id} />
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

      <ArtisanProductFormModal
        isOpen={formOpen}
        editing={editing}
        categories={categories}
        batches={batches}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        title={
          statusTarget?.nextStatus === 'published'
            ? 'Công bố sản phẩm'
            : 'Ẩn sản phẩm khỏi danh mục'
        }
        description={
          statusTarget?.nextStatus === 'published'
            ? `Công bố sản phẩm "${statusTarget.product.name}" lên danh mục công khai (nếu xưởng đang hoạt động)?`
            : `Ẩn sản phẩm "${statusTarget?.product.name ?? ''}" khỏi danh mục công khai? Lô QR và các yêu cầu đã gửi sẽ không bị ảnh hưởng.`
        }
        confirmLabel={statusTarget?.nextStatus === 'published' ? 'Công bố' : 'Ẩn sản phẩm'}
        confirmVariant="primary"
        isLoading={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({
              id: statusTarget.product.id,
              status: statusTarget.nextStatus,
            });
          }
        }}
        onCancel={() => setStatusTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title="Xóa sản phẩm nháp"
        description={`Bạn chắc chắn muốn xóa sản phẩm nháp "${deleting?.name ?? ''}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa"
        confirmVariant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting.id);
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
