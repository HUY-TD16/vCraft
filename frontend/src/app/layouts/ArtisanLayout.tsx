import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/providers/AuthProvider';
import { apiClient } from '@/lib/api-client';
import { PortalShell, type PortalNavItem } from './PortalShell';

interface OwnWorkshopStatusResponse {
  readonly data: {
    readonly status: 'active' | 'suspended';
  };
}

const ARTISAN_NAV_ITEMS: readonly PortalNavItem[] = [
  { to: '/artisan/dashboard', label: 'Tổng quan xưởng', end: true },
  { to: '/artisan/profile', label: 'Hồ sơ xưởng' },
  { to: '/artisan/products', label: 'Sản phẩm' },
  { to: '/artisan/batches', label: 'Lô & Nhật ký' },
  { to: '/artisan/quotes/inbox', label: 'Yêu cầu báo giá' },
  { to: '/artisan/allocations', label: 'Phần việc sản xuất' },
];

export function ArtisanLayout() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ['workshops', 'own'],
    queryFn: () => apiClient.get<OwnWorkshopStatusResponse>('/artisan/workshop'),
    enabled: user?.role === 'artisan' && user.session_level === 'normal',
  });

  const isSuspended = data?.data.status === 'suspended';

  const banner = isSuspended ? (
    <div
      role="alert"
      className="rounded-lg border border-ochre bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      Hộ sản xuất đang ở trạng thái <strong>tạm ngừng hoạt động</strong>. Hồ sơ xưởng tạm ẩn khỏi
      danh mục công khai và không thể gửi báo giá mới; bạn vẫn có thể cập nhật lô gốm, nhật ký và
      hoàn thành các phần việc đã chốt.
    </div>
  ) : undefined;

  return (
    <PortalShell
      portalTitle="Cổng Nghệ nhân"
      navItems={ARTISAN_NAV_ITEMS}
      banner={banner}
    />
  );
}
