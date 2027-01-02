import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Pencil, Plus, QrCode, RotateCcw, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { catalogQueryKeys } from '@/features/catalog/api/queryKeys';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN } from '@/lib/formatters';
import { traceabilityQueryKeys } from '../api/queryKeys';
import {
  createArtisanBatch,
  listArtisanBatches,
  renameArtisanBatch,
} from '../api/traceability.api';
import { BatchStatusBadge } from '../components/BatchStatusBadge';
import { batchFormResolver, type BatchFormValues } from '../schemas/traceability.schema';
import type { BatchDto, BatchStatus } from '../types/traceability.types';

const PAGE_LIMIT = 20;

type StatusTabValue = 'all' | BatchStatus;

const STATUS_TABS: readonly TabItem<StatusTabValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'draft', label: 'Nháp' },
  { value: 'published', label: 'Đã công bố' },
];

export default function ArtisanBatchesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const [statusTab, setStatusTab] = useState<StatusTabValue>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [renaming, setRenaming] = useState<BatchDto | null>(null);

  const filters = {
    status: statusTab === 'all' ? undefined : statusTab,
    search: searchQuery || undefined,
    page,
    limit: PAGE_LIMIT,
  };

  const batchesQuery = useQuery({
    queryKey: traceabilityQueryKeys.artisanBatches(filters),
    queryFn: () => listArtisanBatches(filters),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<BatchFormValues>({
    resolver: batchFormResolver,
    defaultValues: { name: '' },
  });

  const closeModal = () => {
    setFormOpen(false);
    setRenaming(null);
  };

  const openCreate = () => {
    setRenaming(null);
    reset({ name: '' });
    setFormOpen(true);
  };

  const openRename = (batch: BatchDto) => {
    setRenaming(batch);
    reset({ name: batch.name });
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: BatchFormValues) =>
      renaming
        ? renameArtisanBatch(renaming.id, { name: values.name.trim() })
        : createArtisanBatch({ name: values.name.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: traceabilityQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.artisanBatches() });
      showToast(renaming ? 'Đã đổi tên lô sản xuất.' : 'Đã tạo lô sản xuất mới.', 'success');
      closeModal();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const msg = findFieldError(err.errors, 'name');
        if (msg) {
          setError('name', { message: msg });
          return;
        }
        showToast(err.message, 'error');
        return;
      }
      showToast('Không thể lưu thông tin lô sản xuất.', 'error');
    },
  });

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearchQuery(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setStatusTab('all');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const batches = batchesQuery.data?.data ?? [];
  const pagination = batchesQuery.data?.pagination;
  const hasFilters = Boolean(statusTab !== 'all' || searchQuery);

  const columns: readonly TableColumn<BatchDto>[] = [
    {
      key: 'name',
      header: 'Lô sản xuất',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <Link
            to={`/artisan/batches/${row.id}/stages`}
            className="font-medium text-charcoal hover:text-terracotta"
          >
            {row.name}
          </Link>
          <span className="font-mono text-xs text-muted">
            Mã lô #{row.id} &bull; QR: {row.qr_token}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <BatchStatusBadge status={row.status} />,
    },
    {
      key: 'dates',
      header: 'Thời gian',
      render: (row) => (
        <div className="flex flex-col gap-0.5 text-xs text-muted">
          <span>Tạo: {formatDateTimeVN(row.created_at)}</span>
          <span>
            {row.published_at
              ? `Công bố: ${formatDateTimeVN(row.published_at)}`
              : 'Chưa công bố QR'}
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
          <Link
            to={`/artisan/batches/${row.id}/stages`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-terracotta px-3.5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Nhật ký công đoạn</span>
          </Link>
          <Link
            to={`/artisan/batches/${row.id}/qr`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-cobalt bg-surface px-3.5 text-sm font-medium text-cobalt hover:bg-blue-50"
          >
            <QrCode size={15} aria-hidden="true" />
            <span>Thẻ QR</span>
          </Link>
          {row.status === 'draft' && (
            <Button variant="ghost" onClick={() => openRename(row)}>
              <Pencil size={15} aria-hidden="true" />
              <span>Đổi tên</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý Lô sản xuất"
        description="Tạo mẻ gốm, ghi nhật ký công đoạn hiện trường, công bố truy xuất và tải mã QR in dán sản phẩm."
        breadcrumbs={[
          { label: 'Tổng quan xưởng', to: '/artisan/dashboard' },
          { label: 'Lô & Nhật ký' },
        ]}
        actions={
          <Button onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            <span>Tạo lô mới</span>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs">
        <Tabs
          items={STATUS_TABS}
          value={statusTab}
          onChange={(next) => {
            setStatusTab(next);
            setPage(1);
          }}
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md gap-2">
            <Input
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo tên lô sản xuất..."
              aria-label="Tìm lô sản xuất"
            />
            <Button type="submit" variant="secondary" className="shrink-0">
              <Search size={16} aria-hidden="true" />
              <span>Tìm</span>
            </Button>
          </form>

          {hasFilters && (
            <Button variant="ghost" onClick={handleResetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </Button>
          )}
        </div>
      </div>

      {batchesQuery.isPending && <LoadingSpinner label="Đang tải danh sách lô sản xuất..." />}

      {batchesQuery.isError && (
        <ErrorState error={batchesQuery.error} onRetry={() => void batchesQuery.refetch()} />
      )}

      {!batchesQuery.isPending && !batchesQuery.isError && batches.length === 0 && (
        <EmptyState
          title={hasFilters ? 'Không tìm thấy lô sản xuất phù hợp' : 'Xưởng chưa có lô sản xuất nào'}
          description={
            hasFilters
              ? 'Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.'
              : 'Tạo lô sản xuất đầu tiên để bắt đầu ghi nhật ký công đoạn và phát hành mã QR truy xuất.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={handleResetFilters}>
                Xóa bộ lọc
              </Button>
            ) : (
              <Button onClick={openCreate}>
                <Plus size={16} aria-hidden="true" />
                <span>Tạo lô mới</span>
              </Button>
            )
          }
        />
      )}

      {!batchesQuery.isPending && !batchesQuery.isError && batches.length > 0 && (
        <>
          <Table columns={columns} data={batches} rowKey={(row) => row.id} />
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

      <Modal
        isOpen={formOpen}
        title={renaming ? 'Đổi tên lô sản xuất (Nháp)' : 'Tạo lô sản xuất mới'}
        onClose={() => {
          if (!saveMutation.isPending) closeModal();
        }}
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          className="flex flex-col gap-4"
        >
          <FormField
            label="Tên lô / mẻ gốm"
            htmlFor="batch-name"
            required
            hint="VD: Mẻ cốc men trắng 300ml tháng 11/2026 (tối đa 200 ký tự)."
            error={errors.name?.message}
          >
            <Input
              id="batch-name"
              maxLength={200}
              placeholder="Nhập tên lô sản xuất..."
              hasError={Boolean(errors.name)}
              {...register('name')}
            />
          </FormField>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" disabled={saveMutation.isPending} onClick={closeModal}>
              Hủy
            </Button>
            <Button
              type="submit"
              isLoading={saveMutation.isPending}
              loadingLabel={renaming ? 'Đang đổi tên...' : 'Đang tạo lô...'}
            >
              {renaming ? 'Lưu tên mới' : 'Tạo lô nháp'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
