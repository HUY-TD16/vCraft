import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Check,
  Copy,
  History,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldAlert,
  Store,
  Users,
  X,
} from 'lucide-react';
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
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatDateTimeVN } from '@/lib/formatters';
import {
  changeAdminWorkshopStatus,
  createArtisanAccount,
  getAdminWorkshopStatusHistory,
  listAdminAccounts,
  listAdminWorkshops,
  resetAccountPassword,
} from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';
import {
  adminResetPasswordResolver,
  changeWorkshopStatusResolver,
  createArtisanResolver,
  type AdminResetPasswordFormValues,
  type ChangeWorkshopStatusFormValues,
  type CreateArtisanFormValues,
} from '../../schemas/workshop.schema';
import type {
  AdminAccountSummary,
  AdminWorkshop,
  WorkshopStatus,
} from '../../types/workshop.types';

const PAGE_LIMIT = 20;

type SectionMode = 'workshops' | 'buyers';
type StatusFilter = 'all' | WorkshopStatus;

const SECTION_TABS: readonly TabItem<SectionMode>[] = [
  { value: 'workshops', label: 'Hộ gốm & Nghệ nhân' },
  { value: 'buyers', label: 'Tài khoản Khách mua sỉ' },
];

const STATUS_TABS: readonly TabItem<StatusFilter>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'suspended', label: 'Tạm ngừng' },
];

interface ResetTarget {
  readonly accountId: string;
  readonly username: string;
  readonly label: string;
}

interface TempPasswordDialogState {
  readonly title: string;
  readonly username: string;
  readonly temporaryPassword: string;
  readonly expiresAt: string;
  readonly note: string;
}

function WorkshopStatusPill({ status }: { readonly status: WorkshopStatus }) {
  const isActive = status === 'active';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        isActive
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-rose-200 bg-rose-50 text-rose-900',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('h-1.5 w-1.5 rounded-full', isActive ? 'bg-emerald-600' : 'bg-rose-600')}
      />
      {isActive ? 'Đang hoạt động' : 'Tạm ngừng'}
    </span>
  );
}

export default function AdminArtisansPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const [section, setSection] = useState<SectionMode>('workshops');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<ResetTarget | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminWorkshop | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AdminWorkshop | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [tempPasswordDialog, setTempPasswordDialog] =
    useState<TempPasswordDialogState | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const workshopQueryParams = {
    page,
    limit: PAGE_LIMIT,
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: searchTerm || undefined,
  };

  const buyerQueryParams = {
    page,
    limit: PAGE_LIMIT,
    role: 'buyer' as const,
    search: searchTerm || undefined,
  };

  const workshopsQuery = useQuery({
    queryKey: workshopsQueryKeys.adminList(workshopQueryParams),
    queryFn: () => listAdminWorkshops(workshopQueryParams),
    enabled: section === 'workshops',
  });

  const buyersQuery = useQuery({
    queryKey: workshopsQueryKeys.adminAccounts(buyerQueryParams),
    queryFn: () => listAdminAccounts(buyerQueryParams),
    enabled: section === 'buyers',
  });

  const historyQuery = useQuery({
    queryKey: workshopsQueryKeys.adminStatusHistory(historyTarget?.id ?? '', historyPage),
    queryFn: () => getAdminWorkshopStatusHistory(historyTarget!.id, historyPage, 20),
    enabled: Boolean(historyTarget),
  });

  const createForm = useForm<CreateArtisanFormValues>({
    resolver: createArtisanResolver,
    defaultValues: { username: '', workshop_name: '', address: '' },
  });

  const resetForm = useForm<AdminResetPasswordFormValues>({
    resolver: adminResetPasswordResolver,
    defaultValues: { admin_current_password: '', reason: '', verification_evidence: '' },
  });

  const statusForm = useForm<ChangeWorkshopStatusFormValues>({
    resolver: changeWorkshopStatusResolver,
    defaultValues: { status: 'suspended', reason: '' },
  });

  const openCreateModal = () => {
    createForm.reset({ username: '', workshop_name: '', address: '' });
    setCreateOpen(true);
  };

  const openResetModal = (target: ResetTarget) => {
    resetForm.reset({ admin_current_password: '', reason: '', verification_evidence: '' });
    setResetTarget(target);
  };

  const openStatusModal = (workshop: AdminWorkshop) => {
    const nextStatus: WorkshopStatus = workshop.status === 'active' ? 'suspended' : 'active';
    statusForm.reset({ status: nextStatus, reason: '' });
    setStatusTarget(workshop);
  };

  const openHistoryModal = (workshop: AdminWorkshop) => {
    setHistoryPage(1);
    setHistoryTarget(workshop);
  };

  const createMutation = useMutation({
    mutationFn: (values: CreateArtisanFormValues) =>
      createArtisanAccount({
        username: values.username,
        workshop_name: values.workshop_name,
        address: values.address.trim() || null,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: workshopsQueryKeys.all });
      setCreateOpen(false);
      setCopiedPassword(false);
      setTempPasswordDialog({
        title: `Đã cấp tài khoản cho "${res.data.workshop_name}"`,
        username: res.data.username,
        temporaryPassword: res.data.temporary_password,
        expiresAt: res.data.expires_at,
        note: res.data.note,
      });
      showToast('Đã cấp tài khoản hộ gốm mới.', 'success');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.code === 'USERNAME_TAKEN') {
          createForm.setError('username', { message: err.message });
          return;
        }
        const fields: (keyof CreateArtisanFormValues)[] = ['username', 'workshop_name', 'address'];
        let mapped = false;
        for (const field of fields) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            createForm.setError(field, { message: msg });
            mapped = true;
          }
        }
        if (mapped) return;
        showToast(err.message, 'error');
        return;
      }
      showToast('Không thể cấp tài khoản hộ gốm mới.', 'error');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({
      accountId,
      values,
    }: {
      accountId: string;
      values: AdminResetPasswordFormValues;
    }) => resetAccountPassword(accountId, values),
    onSuccess: (res) => {
      const targetUsername = resetTarget?.username ?? res.data.account_id;
      setResetTarget(null);
      setCopiedPassword(false);
      setTempPasswordDialog({
        title: `Đã cấp lại mật khẩu tạm cho "${targetUsername}"`,
        username: targetUsername,
        temporaryPassword: res.data.temporary_password,
        expiresAt: res.data.expires_at,
        note: res.data.note,
      });
      showToast('Đã reset mật khẩu và thu hồi toàn bộ phiên cũ.', 'success');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.code === 'INVALID_CREDENTIALS') {
          resetForm.setError('admin_current_password', {
            message: 'Mật khẩu hiện tại của Admin không đúng.',
          });
          return;
        }
        const fields: (keyof AdminResetPasswordFormValues)[] = [
          'admin_current_password',
          'reason',
          'verification_evidence',
        ];
        let mapped = false;
        for (const field of fields) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            resetForm.setError(field, { message: msg });
            mapped = true;
          }
        }
        if (mapped) return;
        showToast(err.message, 'error');
        return;
      }
      showToast('Không thể cấp lại mật khẩu.', 'error');
    },
  });

  const changeStatusMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ChangeWorkshopStatusFormValues }) =>
      changeAdminWorkshopStatus(id, values),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: workshopsQueryKeys.all });
      setStatusTarget(null);
      showToast(
        variables.values.status === 'suspended'
          ? 'Đã tạm ngừng hoạt động hộ gốm.'
          : 'Đã mở lại hoạt động cho hộ gốm.',
        'success',
      );
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const msg = findFieldError(err.errors, 'reason');
        if (msg) {
          statusForm.setError('reason', { message: msg });
          return;
        }
        showToast(err.message, 'error');
        return;
      }
      showToast('Không thể cập nhật trạng thái xưởng.', 'error');
    },
  });

  const handleCopyTempPassword = async () => {
    if (!tempPasswordDialog) return;
    try {
      await navigator.clipboard.writeText(tempPasswordDialog.temporaryPassword);
      setCopiedPassword(true);
      showToast('Đã sao chép mật khẩu tạm.', 'success');
    } catch {
      showToast('Không thể tự động sao chép, vui lòng bôi đen mật khẩu.', 'error');
    }
  };

  const workshopColumns: readonly TableColumn<AdminWorkshop>[] = [
    {
      key: 'id',
      header: 'Mã hộ',
      className: 'w-20',
      render: (row) => (
        <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs text-muted">
          #{row.id}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Xưởng gốm & Tài khoản',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-serif text-[15px] font-semibold text-charcoal">{row.name}</span>
          <span className="font-mono text-xs text-muted">@{row.account.username}</span>
          {row.address && <span className="text-xs text-muted">{row.address}</span>}
        </div>
      ),
    },
    {
      key: 'public',
      header: 'Hồ sơ',
      className: 'w-32',
      render: (row) => (
        <span
          className={cn(
            'inline-flex rounded-full border px-2.5 py-0.5 text-xs',
            row.is_profile_public
              ? 'border-sky-200 bg-sky-50 text-cobalt'
              : 'border-stone-200 bg-stone-100 text-stone-600',
          )}
        >
          {row.is_profile_public ? 'Công khai' : 'Chưa đủ'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'w-36',
      render: (row) => <WorkshopStatusPill status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'w-96 text-right',
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              openResetModal({
                accountId: row.account.id,
                username: row.account.username,
                label: row.name,
              })
            }
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Reset MK
          </Button>
          <Button
            variant={row.status === 'active' ? 'destructive' : 'secondary'}
            onClick={() => openStatusModal(row)}
          >
            {row.status === 'active' ? (
              <>
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Tạm ngừng
              </>
            ) : (
              <>
                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Mở lại
              </>
            )}
          </Button>
          <Button variant="ghost" onClick={() => openHistoryModal(row)}>
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Lịch sử
          </Button>
        </div>
      ),
    },
  ];

  const buyerColumns: readonly TableColumn<AdminAccountSummary>[] = [
    {
      key: 'id',
      header: 'Mã TK',
      className: 'w-20',
      render: (row) => (
        <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs text-muted">
          #{row.id}
        </span>
      ),
    },
    {
      key: 'account',
      header: 'Khách mua sỉ',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-charcoal">{row.display_name || row.username}</span>
          <span className="font-mono text-xs text-muted">@{row.username}</span>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Điện thoại',
      className: 'w-36',
      render: (row) => <span className="font-mono text-xs text-charcoal">{row.phone || '—'}</span>,
    },
    {
      key: 'created_at',
      header: 'Ngày tạo',
      className: 'w-44',
      render: (row) => (
        <span className="text-xs text-muted">{formatDateTimeVN(row.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'w-40 text-right',
      render: (row) => (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            onClick={() =>
              openResetModal({
                accountId: row.id,
                username: row.username,
                label: row.display_name || row.username,
              })
            }
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Reset MK
          </Button>
        </div>
      ),
    },
  ];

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

  const workshops = workshopsQuery.data?.data ?? [];
  const workshopsPagination = workshopsQuery.data?.pagination;
  const buyers = buyersQuery.data?.data ?? [];
  const buyersPagination = buyersQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý hộ gốm & tài khoản"
        description="Cấp tài khoản hộ nghệ nhân, cấp lại mật khẩu tạm một lần, tạm ngừng hoặc khôi phục hoạt động xưởng."
        breadcrumbs={[
          { label: 'Ban quản lý', to: '/admin/dashboard' },
          { label: 'Quản lý hộ gốm' },
        ]}
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            + Cấp tài khoản mới
          </Button>
        }
      />

      <div className="rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            items={SECTION_TABS}
            value={section}
            onChange={(next) => {
              setSection(next);
              setPage(1);
            }}
            className="border-b-0 pb-0"
          />

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                aria-label="Tìm kiếm hộ gốm hoặc tài khoản"
                placeholder={
                  section === 'workshops'
                    ? 'Tìm tên xưởng, username...'
                    : 'Tìm tên đơn vị, username...'
                }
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

        {section === 'workshops' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-terracotta/10 pt-4">
            <Tabs
              items={STATUS_TABS}
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next);
                setPage(1);
              }}
              className="border-b-0 pb-0"
            />
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Store className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
              {workshopsPagination ? `${workshopsPagination.total_records} hộ gốm` : '—'}
            </span>
          </div>
        )}

        {section === 'buyers' && (
          <div className="mt-4 flex items-center justify-between border-t border-terracotta/10 pt-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              Tra cứu tài khoản Khách mua sỉ để hỗ trợ cấp lại mật khẩu tạm sau khi xác minh danh tính.
            </span>
            <span>{buyersPagination ? `${buyersPagination.total_records} tài khoản` : '—'}</span>
          </div>
        )}
      </div>

      {section === 'workshops' && (
        <>
          {workshopsQuery.isPending && <LoadingSpinner label="Đang tải danh sách hộ gốm..." />}
          {workshopsQuery.isError && (
            <ErrorState
              error={workshopsQuery.error}
              onRetry={() => void workshopsQuery.refetch()}
            />
          )}
          {!workshopsQuery.isPending && !workshopsQuery.isError && workshops.length === 0 && (
            <EmptyState
              title="Chưa có hộ gốm phù hợp"
              description="Cấp tài khoản hộ gốm đầu tiên hoặc thay đổi bộ lọc tìm kiếm."
              action={<Button onClick={openCreateModal}>+ Cấp tài khoản mới</Button>}
            />
          )}
          {!workshopsQuery.isPending && !workshopsQuery.isError && workshops.length > 0 && (
            <div className="space-y-4">
              <Table columns={workshopColumns} data={workshops} rowKey={(row) => row.id} />
              {workshopsPagination && (
                <Pagination
                  page={workshopsPagination.page}
                  totalPages={workshopsPagination.total_pages}
                  totalRecords={workshopsPagination.total_records}
                  onPageChange={setPage}
                />
              )}
            </div>
          )}
        </>
      )}

      {section === 'buyers' && (
        <>
          {buyersQuery.isPending && <LoadingSpinner label="Đang tải danh sách tài khoản Buyer..." />}
          {buyersQuery.isError && (
            <ErrorState error={buyersQuery.error} onRetry={() => void buyersQuery.refetch()} />
          )}
          {!buyersQuery.isPending && !buyersQuery.isError && buyers.length === 0 && (
            <EmptyState
              title="Không tìm thấy tài khoản Khách mua sỉ"
              description="Thử tìm bằng tên đăng nhập hoặc tên đơn vị khác."
            />
          )}
          {!buyersQuery.isPending && !buyersQuery.isError && buyers.length > 0 && (
            <div className="space-y-4">
              <Table columns={buyerColumns} data={buyers} rowKey={(row) => row.id} />
              {buyersPagination && (
                <Pagination
                  page={buyersPagination.page}
                  totalPages={buyersPagination.total_pages}
                  totalRecords={buyersPagination.total_records}
                  onPageChange={setPage}
                />
              )}
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={createOpen}
        title="Cấp tài khoản hộ gốm mới"
        onClose={() => {
          if (!createMutation.isPending) setCreateOpen(false);
        }}
      >
        <form
          onSubmit={createForm.handleSubmit((values) => createMutation.mutate(values))}
          className="flex flex-col gap-4"
        >
          <FormField
            label="Tên đăng nhập (Username)"
            htmlFor="artisan-username"
            required
            hint="4–32 ký tự: chữ cái, số, dấu chấm (.) hoặc gạch dưới (_)."
            error={createForm.formState.errors.username?.message}
          >
            <Input
              id="artisan-username"
              placeholder="VD: gom_minh_long"
              hasError={Boolean(createForm.formState.errors.username)}
              {...createForm.register('username')}
            />
          </FormField>

          <FormField
            label="Tên xưởng gốm"
            htmlFor="artisan-workshop-name"
            required
            error={createForm.formState.errors.workshop_name?.message}
          >
            <Input
              id="artisan-workshop-name"
              placeholder="VD: Xưởng gốm Minh Long Bát Tràng"
              hasError={Boolean(createForm.formState.errors.workshop_name)}
              {...createForm.register('workshop_name')}
            />
          </FormField>

          <FormField
            label="Địa chỉ xưởng"
            htmlFor="artisan-address"
            error={createForm.formState.errors.address?.message}
          >
            <Input
              id="artisan-address"
              placeholder="VD: Xóm 2, Giang Cao, Bát Tràng, Gia Lâm, Hà Nội"
              hasError={Boolean(createForm.formState.errors.address)}
              {...createForm.register('address')}
            />
          </FormField>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="ghost"
              disabled={createMutation.isPending}
              onClick={() => setCreateOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              Cấp tài khoản
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(resetTarget)}
        title={`Cấp lại mật khẩu tạm — @${resetTarget?.username ?? ''}`}
        onClose={() => {
          if (!resetPasswordMutation.isPending) setResetTarget(null);
        }}
      >
        <form
          onSubmit={resetForm.handleSubmit((values) => {
            if (resetTarget) {
              resetPasswordMutation.mutate({ accountId: resetTarget.accountId, values });
            }
          })}
          className="flex flex-col gap-4"
        >
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
            Thao tác này sẽ thu hồi toàn bộ phiên đăng nhập hiện tại của{' '}
            <strong>{resetTarget?.label}</strong> và cấp mật khẩu tạm có hiệu lực 72 giờ.
          </p>

          <FormField
            label="Mật khẩu hiện tại của Admin"
            htmlFor="reset-admin-password"
            required
            error={resetForm.formState.errors.admin_current_password?.message}
          >
            <Input
              id="reset-admin-password"
              type="password"
              autoComplete="current-password"
              hasError={Boolean(resetForm.formState.errors.admin_current_password)}
              {...resetForm.register('admin_current_password')}
            />
          </FormField>

          <FormField
            label="Lý do cấp lại mật khẩu"
            htmlFor="reset-reason"
            required
            error={resetForm.formState.errors.reason?.message}
          >
            <Input
              id="reset-reason"
              placeholder="VD: Chủ xưởng quên mật khẩu sau khi đổi điện thoại"
              hasError={Boolean(resetForm.formState.errors.reason)}
              {...resetForm.register('reason')}
            />
          </FormField>

          <FormField
            label="Căn cứ xác minh danh tính"
            htmlFor="reset-evidence"
            required
            error={resetForm.formState.errors.verification_evidence?.message}
          >
            <textarea
              id="reset-evidence"
              rows={3}
              placeholder="VD: Xác minh trực tiếp tại văn phòng Ban quản lý kèm CCCD"
              className={cn(
                'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-charcoal focus:outline-2 focus:outline-offset-0',
                resetForm.formState.errors.verification_evidence
                  ? 'border-red-500 focus:border-red-600 focus:outline-red-200'
                  : 'border-terracotta/25 focus:border-terracotta focus:outline-terracotta/30',
              )}
              {...resetForm.register('verification_evidence')}
            />
          </FormField>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="ghost"
              disabled={resetPasswordMutation.isPending}
              onClick={() => setResetTarget(null)}
            >
              Hủy
            </Button>
            <Button type="submit" isLoading={resetPasswordMutation.isPending}>
              Xác nhận cấp mật khẩu tạm
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(tempPasswordDialog)}
        title={tempPasswordDialog?.title ?? 'Mật khẩu tạm một lần'}
        onClose={() => setTempPasswordDialog(null)}
      >
        {tempPasswordDialog && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ochre" aria-hidden="true" />
              <span>
                Mật khẩu tạm này chỉ hiển thị <strong>duy nhất 1 lần</strong>. Hãy sao chép và bàn
                giao qua kênh trực tiếp cho chủ tài khoản; người dùng bắt buộc đổi mật khẩu ở lần
                đăng nhập đầu tiên.
              </span>
            </div>

            <div className="rounded-2xl border border-terracotta/20 bg-porcelain p-4">
              <p className="text-xs text-muted">Tài khoản</p>
              <p className="font-mono text-sm font-semibold text-charcoal">
                @{tempPasswordDialog.username}
              </p>

              <p className="mt-3 text-xs text-muted">Mật khẩu tạm</p>
              <div className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-terracotta/25 bg-surface px-3.5 py-2.5">
                <code className="font-mono text-base font-bold tracking-wide text-terracotta select-all">
                  {tempPasswordDialog.temporaryPassword}
                </code>
                <Button variant="secondary" onClick={() => void handleCopyTempPassword()}>
                  {copiedPassword ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Sao chép
                    </>
                  )}
                </Button>
              </div>

              <p className="mt-3 text-xs text-muted">
                Hết hạn lúc:{' '}
                <strong className="text-charcoal">
                  {formatDateTimeVN(tempPasswordDialog.expiresAt)}
                </strong>
              </p>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setTempPasswordDialog(null)}>Tôi đã lưu lại</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(statusTarget)}
        title={
          statusTarget?.status === 'active'
            ? `Tạm ngừng hoạt động — ${statusTarget.name}`
            : `Mở lại hoạt động — ${statusTarget?.name ?? ''}`
        }
        onClose={() => {
          if (!changeStatusMutation.isPending) setStatusTarget(null);
        }}
      >
        <form
          onSubmit={statusForm.handleSubmit((values) => {
            if (statusTarget) {
              changeStatusMutation.mutate({ id: statusTarget.id, values });
            }
          })}
          className="flex flex-col gap-4"
        >
          <p className="text-sm text-muted">
            {statusTarget?.status === 'active'
              ? 'Xưởng tạm ngừng sẽ bị ẩn khỏi danh mục/bản đồ công khai và không thể gửi báo giá mới (vẫn tiếp tục xử lý phần việc đã chốt).'
              : 'Xưởng sẽ được khôi phục trạng thái hoạt động và hiển thị lại nếu hồ sơ đạt đủ điều kiện công khai.'}
          </p>

          <FormField
            label="Lý do thay đổi trạng thái"
            htmlFor="status-reason"
            required
            error={statusForm.formState.errors.reason?.message}
          >
            <textarea
              id="status-reason"
              rows={3}
              placeholder="Ghi rõ lý do để lưu vào nhật ký kiểm toán..."
              className={cn(
                'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-charcoal focus:outline-2 focus:outline-offset-0',
                statusForm.formState.errors.reason
                  ? 'border-red-500 focus:border-red-600 focus:outline-red-200'
                  : 'border-terracotta/25 focus:border-terracotta focus:outline-terracotta/30',
              )}
              {...statusForm.register('reason')}
            />
          </FormField>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="ghost"
              disabled={changeStatusMutation.isPending}
              onClick={() => setStatusTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant={statusTarget?.status === 'active' ? 'destructive' : 'primary'}
              isLoading={changeStatusMutation.isPending}
            >
              {statusTarget?.status === 'active' ? 'Xác nhận tạm ngừng' : 'Xác nhận mở lại'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(historyTarget)}
        title={`Lịch sử trạng thái — ${historyTarget?.name ?? ''}`}
        onClose={() => setHistoryTarget(null)}
      >
        <div className="space-y-4">
          {historyQuery.isPending && <LoadingSpinner label="Đang tải lịch sử trạng thái..." />}
          {historyQuery.isError && (
            <ErrorState error={historyQuery.error} onRetry={() => void historyQuery.refetch()} />
          )}
          {!historyQuery.isPending &&
            !historyQuery.isError &&
            (historyQuery.data?.data.length ?? 0) === 0 && (
              <EmptyState
                title="Chưa có bản ghi lịch sử"
                description="Chưa có sự kiện thay đổi trạng thái nào cho xưởng này."
              />
            )}

          {!historyQuery.isPending &&
            !historyQuery.isError &&
            (historyQuery.data?.data.length ?? 0) > 0 && (
              <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                {historyQuery.data!.data.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-xl border border-terracotta/15 bg-porcelain p-3.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-charcoal">
                        {event.prev_status ? `${event.prev_status} → ${event.new_status}` : `Khởi tạo (${event.new_status})`}
                      </span>
                      <span className="text-xs text-muted">
                        {formatDateTimeVN(event.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Thực hiện bởi: {event.actor.display_name || `#${event.actor.id}`}
                    </p>
                    {event.reason && (
                      <p className="mt-1.5 text-xs text-charcoal">Lý do: {event.reason}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

          {historyQuery.data?.pagination && historyQuery.data.pagination.total_pages > 1 && (
            <Pagination
              page={historyQuery.data.pagination.page}
              totalPages={historyQuery.data.pagination.total_pages}
              totalRecords={historyQuery.data.pagination.total_records}
              onPageChange={setHistoryPage}
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
