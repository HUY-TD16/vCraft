import { PortalShell, type PortalNavItem } from './PortalShell';

const ADMIN_NAV_ITEMS: readonly PortalNavItem[] = [
  { to: '/admin/dashboard', label: 'Bảng điều hành', end: true },
  { to: '/admin/artisans', label: 'Quản lý hộ gốm' },
  { to: '/admin/quote-requests', label: 'Đơn mua sỉ' },
  { to: '/admin/categories', label: 'Phân loại gốm' },
  { to: '/admin/community', label: 'Tin tức cộng đồng' },
  { to: '/admin/audit-logs', label: 'Nhật ký kiểm toán' },
];

export function AdminLayout() {
  return <PortalShell portalTitle="Cổng Ban quản lý" navItems={ADMIN_NAV_ITEMS} />;
}
