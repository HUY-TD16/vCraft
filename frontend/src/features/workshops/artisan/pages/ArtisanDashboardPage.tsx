import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Inbox,
  Package,
  QrCode,
  Store,
} from 'lucide-react';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { WorkshopVisitorBadge } from '@/components/ui/StateBadge';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { getOwnWorkshop, updateOwnWorkshopVisitors } from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';
import type { OwnWorkshopResponse } from '../../types/workshop.types';

const MISSING_FIELD_LABELS: Record<string, string> = {
  name: 'Tên xưởng gốm',
  address: 'Địa chỉ xưởng',
  story: 'Câu chuyện gia đình làm nghề',
  images: 'Ít nhất 1 ảnh xưởng (hoặc ảnh đại diện)',
  avatar: 'Ảnh đại diện xưởng',
  status: 'Xưởng đang ở trạng thái hoạt động',
};

const QUICK_LINKS = [
  {
    to: '/artisan/profile',
    title: 'Hồ sơ xưởng & bản đồ',
    description: 'Cập nhật câu chuyện nghề, tọa độ GPS, thư viện ảnh và chứng nhận.',
    icon: Store,
  },
  {
    to: '/artisan/products',
    title: 'Sản phẩm của xưởng',
    description: 'Quản lý danh mục mẫu gốm trưng bày và giới thiệu tới khách mua sỉ.',
    icon: Package,
  },
  {
    to: '/artisan/batches',
    title: 'Lô gốm & Nhật ký QR',
    description: 'Ghi nhận các mốc công đoạn sản xuất và xuất mã QR truy xuất nguồn gốc.',
    icon: QrCode,
  },
  {
    to: '/artisan/quotes/inbox',
    title: 'Yêu cầu báo giá sỉ',
    description: 'Xem yêu cầu đặt hàng phù hợp và gửi báo giá trực tiếp cho Khách mua sỉ.',
    icon: Inbox,
  },
  {
    to: '/artisan/allocations',
    title: 'Phần việc sản xuất',
    description: 'Theo dõi tiến độ các lô hàng đã chốt và xác nhận bàn giao.',
    icon: ClipboardList,
  },
  {
    to: '/community',
    title: 'Bảng tin làng nghề',
    description: 'Cập nhật lịch điện, nguyên liệu và chính sách từ Ban quản lý.',
    icon: FileText,
  },
] as const;

export default function ArtisanDashboardPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: workshopsQueryKeys.own(),
    queryFn: getOwnWorkshop,
  });

  const visitorMutation = useMutation({
    mutationFn: (nextValue: boolean) => updateOwnWorkshopVisitors(nextValue),
    onSuccess: (res) => {
      queryClient.setQueryData<OwnWorkshopResponse>(workshopsQueryKeys.own(), (prev) =>
        prev
          ? {
              ...prev,
              data: {
                ...prev.data,
                accepting_visitors: res.data.accepting_visitors,
              },
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: workshopsQueryKeys.all });
      showToast(
        res.data.accepting_visitors
          ? 'Đã bật trạng thái mở cửa đón khách tham quan.'
          : 'Đã chuyển sang trạng thái tạm đóng cửa đón khách.',
        'success',
      );
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái đón khách.',
        'error',
      );
    },
  });

  if (isPending) {
    return <LoadingSpinner label="Đang tải thông tin tổng quan xưởng..." />;
  }

  if (isError || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const workshop = data.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={workshop.name}
        description="Bảng điều hành dành cho hộ nghệ nhân: quản lý trạng thái đón khách, độ hoàn thiện hồ sơ và lối tắt tác nghiệp."
        breadcrumbs={[
          { label: 'Cổng Nghệ nhân' },
          { label: 'Tổng quan xưởng' },
        ]}
        actions={
          workshop.is_profile_public ? (
            <Link to={`/workshops/${workshop.id}`}>
              <Button variant="secondary">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Xem hồ sơ công khai
              </Button>
            </Link>
          ) : (
            <Link to="/artisan/profile">
              <Button>Hoàn thiện hồ sơ xưởng</Button>
            </Link>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-terracotta/15 bg-surface p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-charcoal">
                Trạng thái mở cửa đón khách
              </h2>
              <p className="mt-1 text-sm text-muted">
                Trạng thái này hiển thị trực tiếp trên Bản đồ số làng nghề và hồ sơ công khai của
                xưởng.
              </p>
            </div>
            <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-terracotta/15 bg-porcelain p-4">
            <div className="text-sm text-charcoal">
              {workshop.accepting_visitors
                ? 'Xưởng đang hiển thị sẵn sàng đón khách ghé thăm.'
                : 'Xưởng đang tạm đóng cửa đón khách tham quan.'}
            </div>
            <Button
              variant={workshop.accepting_visitors ? 'secondary' : 'primary'}
              isLoading={visitorMutation.isPending}
              onClick={() => visitorMutation.mutate(!workshop.accepting_visitors)}
            >
              {workshop.accepting_visitors ? 'Tạm đóng cửa đón khách' : 'Mở cửa đón khách'}
            </Button>
          </div>
        </section>

        <section
          className={cn(
            'rounded-2xl border p-6 shadow-xs',
            workshop.is_profile_public
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-amber-200 bg-amber-50/50',
          )}
        >
          <div className="flex items-start gap-3">
            {workshop.is_profile_public ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ochre" aria-hidden="true" />
            )}
            <div className="flex-1">
              <h2 className="font-serif text-lg font-semibold text-charcoal">
                {workshop.is_profile_public
                  ? 'Hồ sơ xưởng đã đủ điều kiện công khai'
                  : 'Hồ sơ xưởng chưa hiển thị công khai'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {workshop.is_profile_public
                  ? 'Khách tham quan và Khách mua sỉ có thể tìm thấy xưởng của bạn trên Bản đồ số và danh sách xưởng.'
                  : 'Vui lòng bổ sung đầy đủ các thông tin còn thiếu dưới đây để hồ sơ tự động công khai.'}
              </p>

              {!workshop.is_profile_public && (workshop.missing_public_fields?.length ?? 0) > 0 && (
                <ul className="mt-3 space-y-1.5 text-sm text-charcoal">
                  {workshop.missing_public_fields.map((field) => (
                    <li key={field} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-ochre" aria-hidden="true" />
                      <span>{MISSING_FIELD_LABELS[field] ?? field}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4">
                <Link to="/artisan/profile">
                  <Button variant="secondary">
                    {workshop.is_profile_public ? 'Chỉnh sửa hồ sơ xưởng' : 'Bổ sung hồ sơ ngay'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-4 font-serif text-xl font-semibold text-charcoal">
          Lối tắt tác nghiệp nhanh
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col rounded-2xl border border-terracotta/15 bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-terracotta">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-serif text-base font-semibold text-charcoal transition-colors group-hover:text-terracotta">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-muted">{item.description}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-medium text-terracotta">
                  Mở mục này
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
