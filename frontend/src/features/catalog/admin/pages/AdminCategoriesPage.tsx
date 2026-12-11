import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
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
import { ApiError } from '@/lib/api-client';
import {
  createAdminCategory,
  deleteAdminCategory,
  listAdminCategories,
  updateAdminCategory,
} from '../../api/categories.api';
import { catalogQueryKeys } from '../../api/queryKeys';
import { categoryFormResolver, type CategoryFormValues } from '../../schemas/category.schema';
import type { AdminCategory } from '../../types/category.types';

const PAGE_LIMIT = 20;

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: catalogQueryKeys.adminCategories(page, PAGE_LIMIT),
    queryFn: () => listAdminCategories(page, PAGE_LIMIT),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: categoryFormResolver,
    defaultValues: { name: '', is_active: true },
  });

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    reset({ name: '', is_active: true });
    setFormOpen(true);
  };

  const openEdit = (category: AdminCategory) => {
    setEditing(category);
    reset({ name: category.name, is_active: category.is_active });
    setFormOpen(true);
  };

  const handleFormError = (err: unknown) => {
    if (err instanceof ApiError) {
      if (err.code === 'NAME_TAKEN') {
        setError('name', { message: err.message });
        return;
      }
      const fieldMsg = findFieldError(err.errors, 'name');
      if (fieldMsg) {
        setError('name', { message: fieldMsg });
        return;
      }
      showToast(err.message, 'error');
      return;
    }
    showToast('Không thể lưu phân loại sản phẩm.', 'error');
  };

  const saveMutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      editing
        ? updateAdminCategory(editing.id, values)
        : createAdminCategory({ name: values.name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.all });
      showToast(editing ? 'Đã cập nhật phân loại.' : 'Đã thêm phân loại mới.', 'success');
      closeForm();
    },
    onError: handleFormError,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminCategory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.all });
      showToast('Đã xóa phân loại.', 'success');
      setDeleting(null);
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Không thể xóa phân loại.', 'error');
    },
  });

  const columns: readonly TableColumn<AdminCategory>[] = [
    {
      key: 'id',
      header: 'Mã',
      render: (row) => <span className="font-mono text-xs text-muted">#{row.id}</span>,
      className: 'w-24',
    },
    {
      key: 'name',
      header: 'Tên phân loại',
      render: (row) => <span className="font-medium text-charcoal">{row.name}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <span
          className={
            row.is_active
              ? 'inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800'
              : 'inline-flex rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600'
          }
        >
          {row.is_active ? 'Đang kích hoạt' : 'Tạm ẩn'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'w-44 text-right',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => openEdit(row)}>
            Sửa
          </Button>
          <Button variant="destructive" onClick={() => setDeleting(row)}>
            Xóa
          </Button>
        </div>
      ),
    },
  ];

  const categories = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div>
      <PageHeader
        title="Quản lý phân loại sản phẩm"
        description="Danh mục các nhóm gốm chuẩn áp dụng cho toàn bộ xưởng và yêu cầu mua sỉ."
        breadcrumbs={[
          { label: 'Ban quản lý', to: '/admin/dashboard' },
          { label: 'Phân loại gốm' },
        ]}
        actions={<Button onClick={openCreate}>+ Thêm phân loại</Button>}
      />

      {isPending && <LoadingSpinner label="Đang tải danh sách phân loại..." />}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isPending && !isError && categories.length === 0 && (
        <EmptyState
          title="Chưa có phân loại sản phẩm"
          description="Tạo phân loại đầu tiên để các hộ gốm gắn vào sản phẩm."
          action={<Button onClick={openCreate}>+ Thêm phân loại</Button>}
        />
      )}

      {!isPending && !isError && categories.length > 0 && (
        <>
          <Table columns={columns} data={categories} rowKey={(row) => row.id} />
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
        title={editing ? 'Chỉnh sửa phân loại' : 'Thêm phân loại mới'}
        onClose={() => {
          if (!saveMutation.isPending) closeForm();
        }}
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          className="flex flex-col gap-4"
        >
          <FormField
            label="Tên phân loại"
            htmlFor="category-name"
            required
            error={errors.name?.message}
          >
            <Input
              id="category-name"
              placeholder="VD: Ấm, chén và cốc"
              hasError={Boolean(errors.name)}
              {...register('name')}
            />
          </FormField>

          {editing && (
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-charcoal">
              <input
                type="checkbox"
                className="h-4 w-4 accent-terracotta"
                {...register('is_active')}
              />
              <span>Đang kích hoạt</span>
            </label>
          )}

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" disabled={saveMutation.isPending} onClick={closeForm}>
              Hủy
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Tạo phân loại'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title="Xóa phân loại sản phẩm"
        description={`Bạn chắc chắn muốn xóa phân loại "${deleting?.name ?? ''}"?`}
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
