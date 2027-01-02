import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  EyeOff,
  FilePenLine,
  Globe,
  Newspaper,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatDateTimeVN } from '@/lib/formatters';
import {
  changeAdminNewsStatus,
  createAdminNews,
  deleteAdminNews,
  listAdminNews,
  updateAdminNews,
} from '../../api/news.api';
import { communityQueryKeys } from '../../api/queryKeys';
import {
  NEWS_POST_TYPE_LABELS,
  NewsPostStatusBadge,
  NewsPostTypeBadge,
} from '../../components/NewsBadges';
import { newsFormResolver, type NewsFormValues } from '../../schemas/news.schema';
import {
  NEWS_POST_TYPES,
  type AdminNewsItem,
  type NewsPostStatus,
  type NewsPostType,
} from '../../types/news.types';

const PAGE_LIMIT = 20;

type StatusFilter = 'all' | NewsPostStatus;
type TypeFilter = 'all' | NewsPostType;

const STATUS_TABS: readonly TabItem<StatusFilter>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'published', label: 'Đã công bố' },
  { value: 'draft', label: 'Bản nháp' },
];

const DEFAULT_FORM_VALUES: NewsFormValues = {
  title: '',
  post_type: 'announcement',
  content: '',
};

const SELECT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-terracotta/25 bg-surface px-3.5 text-sm text-charcoal transition-colors focus:border-terracotta focus:outline-2 focus:outline-offset-0 focus:outline-terracotta/30';

export default function AdminCommunityPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editing, setEditing] = useState<AdminNewsItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<AdminNewsItem | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const queryParams = {
    page,
    limit: PAGE_LIMIT,
    status: statusFilter === 'all' ? undefined : statusFilter,
    post_type: typeFilter === 'all' ? undefined : typeFilter,
    search: searchTerm || undefined,
  };

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: communityQueryKeys.adminList(queryParams),
    queryFn: () => listAdminNews(queryParams),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<NewsFormValues>({
    resolver: newsFormResolver,
    defaultValues: DEFAULT_FORM_VALUES,
  });

  const titleValue = watch('title');
  const contentValue = watch('content');

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    reset(DEFAULT_FORM_VALUES);
    setFormOpen(true);
  };

  const openEdit = (post: AdminNewsItem) => {
    setEditing(post);
    reset({
      title: post.title,
      post_type: post.post_type,
      content: post.content,
    });
    setFormOpen(true);
  };

  const handleFormError = (err: unknown) => {
    if (err instanceof ApiError) {
      const fields: (keyof NewsFormValues)[] = ['title', 'post_type', 'content'];
      let mapped = false;
      for (const field of fields) {
        const msg = findFieldError(err.errors, field);
        if (msg) {
          setError(field, { message: msg });
          mapped = true;
        }
      }
      if (mapped) return;
      showToast(err.message, 'error');
      return;
    }
    showToast('Không thể lưu bài viết tin tức.', 'error');
  };

  const saveMutation = useMutation({
    mutationFn: (values: NewsFormValues) =>
      editing ? updateAdminNews(editing.id, values) : createAdminNews(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: communityQueryKeys.all });
      showToast(editing ? 'Đã cập nhật bài viết.' : 'Đã tạo bản nháp bài viết mới.', 'success');
      closeForm();
    },
    onError: handleFormError,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: NewsPostStatus }) =>
      changeAdminNewsStatus(id, { status }),
    onMutate: ({ id }) => {
      setTogglingId(id);
    },
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: communityQueryKeys.all });
      showToast(
        variables.status === 'published'
          ? 'Đã công bố bài viết lên bảng tin.'
          : 'Đã ẩn bài viết về trạng thái nháp.',
        'success',
      );
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể thay đổi trạng thái bài viết.',
        'error',
      );
    },
    onSettled: () => {
      setTogglingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminNews(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: communityQueryKeys.all });
      showToast('Đã xóa bài viết nháp.', 'success');
      setDeleting(null);
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Không thể xóa bài viết.', 'error');
    },
  });

  const columns: readonly TableColumn<AdminNewsItem>[] = [
    {
      key: 'id',
      header: 'Mã',
      className: 'w-20',
      render: (row) => (
        <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-medium text-muted">
          #{row.id}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Bài viết',
      render: (row) => (
        <div className="flex flex-col gap-1.5">
          <span className="font-serif text-[15px] font-semibold leading-snug text-charcoal">
            {row.title}
          </span>
          <div>
            <NewsPostTypeBadge postType={row.post_type} />
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'w-36',
      render: (row) => <NewsPostStatusBadge status={row.status} />,
    },
    {
      key: 'time',
      header: 'Thời gian',
      className: 'w-48',
      render: (row) => (
        <div className="flex flex-col text-xs">
          <span className="font-medium text-charcoal">
            {formatDateTimeVN(row.published_at ?? row.created_at)}
          </span>
          <span className="text-muted">
            {row.published_at ? 'Ngày công bố' : 'Ngày tạo bản nháp'}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'w-80 text-right',
      render: (row) => {
        const isPublished = row.status === 'published';
        const nextStatus: NewsPostStatus = isPublished ? 'draft' : 'published';
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              isLoading={togglingId === row.id}
              onClick={() => statusMutation.mutate({ id: row.id, status: nextStatus })}
            >
              {isPublished ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Ẩn bài
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  Công bố
                </>
              )}
            </Button>
            <Button variant="secondary" onClick={() => openEdit(row)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Sửa
            </Button>
            <Button
              variant="destructive"
              disabled={isPublished}
              title={
                isPublished
                  ? 'Chỉ có thể xóa bài ở trạng thái bản nháp'
                  : 'Xóa bài viết nháp'
              }
              onClick={() => setDeleting(row)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa
            </Button>
          </div>
        );
      },
    },
  ];

  const posts = data?.data ?? [];
  const pagination = data?.pagination;
  const publishedOnPage = posts.filter((item) => item.status === 'published').length;
  const draftOnPage = posts.length - publishedOnPage;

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
    <div className="space-y-6">
      <PageHeader
        title="Quản lý tin tức cộng đồng"
        description="Soạn thảo, công bố hoặc ẩn các thông báo chính thức của Ban quản lý làng gốm Bát Tràng."
        breadcrumbs={[
          { label: 'Ban quản lý', to: '/admin/dashboard' },
          { label: 'Tin tức cộng đồng' },
        ]}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            + Tạo bài viết
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs">
          <div>
            <p className="text-xs font-medium text-muted">Kết quả theo bộ lọc</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-charcoal">
              {pagination ? pagination.total_records : '—'}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-terracotta">
            <Newspaper className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-surface p-4 shadow-xs">
          <div>
            <p className="text-xs font-medium text-muted">Đã công bố (trang này)</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-emerald-900">
              {isPending ? '—' : publishedOnPage}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Globe className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-surface p-4 shadow-xs">
          <div>
            <p className="text-xs font-medium text-muted">Bản nháp (trang này)</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-stone-700">
              {isPending ? '—' : draftOnPage}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
            <FilePenLine className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            items={STATUS_TABS}
            value={statusFilter}
            onChange={(next) => {
              setStatusFilter(next);
              setPage(1);
            }}
            className="border-b-0 pb-0"
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Lọc theo loại bài viết"
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as TypeFilter);
                setPage(1);
              }}
              className={cn(SELECT_CLASS, 'sm:w-52')}
            >
              <option value="all">Tất cả phân loại</option>
              {NEWS_POST_TYPES.map((type) => (
                <option key={type} value={type}>
                  {NEWS_POST_TYPE_LABELS[type]}
                </option>
              ))}
            </select>

            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Tìm kiếm bài viết"
                  placeholder="Tìm theo tiêu đề..."
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="pr-9 pl-10"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={clearSearch}
                    className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-brand-100 hover:text-charcoal"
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
        </div>
      </div>

      {isPending && <LoadingSpinner label="Đang tải danh sách bài viết..." />}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isPending && !isError && posts.length === 0 && (
        <EmptyState
          title="Chưa có bài viết nào"
          description={
            searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
              ? 'Không tìm thấy bài viết phù hợp với bộ lọc hiện tại.'
              : 'Tạo bài viết đầu tiên để thông báo tới cộng đồng nghệ nhân và khách tham quan.'
          }
          action={<Button onClick={openCreate}>+ Tạo bài viết</Button>}
        />
      )}

      {!isPending && !isError && posts.length > 0 && (
        <div className="space-y-4">
          <Table columns={columns} data={posts} rowKey={(row) => row.id} />
          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <Modal
        isOpen={formOpen}
        title={editing ? `Chỉnh sửa bài viết #${editing.id}` : 'Tạo bài viết mới'}
        onClose={() => {
          if (!saveMutation.isPending) closeForm();
        }}
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          className="flex flex-col gap-4"
        >
          <FormField
            label="Tiêu đề bài viết"
            htmlFor="news-title"
            required
            hint={`${titleValue.length}/300 ký tự`}
            error={errors.title?.message}
          >
            <Input
              id="news-title"
              placeholder="VD: Thông báo lịch cắt điện khu vực xóm 2"
              hasError={Boolean(errors.title)}
              {...register('title')}
            />
          </FormField>

          <FormField
            label="Phân loại"
            htmlFor="news-post-type"
            required
            error={errors.post_type?.message}
          >
            <select
              id="news-post-type"
              className={cn(
                SELECT_CLASS,
                errors.post_type && 'border-red-500 focus:border-red-600 focus:outline-red-200',
              )}
              {...register('post_type')}
            >
              {NEWS_POST_TYPES.map((type) => (
                <option key={type} value={type}>
                  {NEWS_POST_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Nội dung"
            htmlFor="news-content"
            required
            hint={`${contentValue.length.toLocaleString('vi-VN')}/50.000 ký tự`}
            error={errors.content?.message}
          >
            <textarea
              id="news-content"
              rows={8}
              placeholder="Nhập nội dung chi tiết thông báo..."
              className={cn(
                'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-charcoal placeholder:text-muted/70 transition-colors focus:outline-2 focus:outline-offset-0',
                errors.content
                  ? 'border-red-500 focus:border-red-600 focus:outline-red-200'
                  : 'border-terracotta/25 focus:border-terracotta focus:outline-terracotta/30',
              )}
              {...register('content')}
            />
          </FormField>

          <div className="mt-2 flex flex-col-reverse gap-2 border-t border-terracotta/10 pt-4 sm:flex-row sm:justify-end">
            <Button variant="ghost" disabled={saveMutation.isPending} onClick={closeForm}>
              Hủy
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Tạo bản nháp'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title="Xóa bài viết nháp"
        description={`Bạn chắc chắn muốn xóa bài viết "${deleting?.title ?? ''}"? Hành động này không thể hoàn tác.`}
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
