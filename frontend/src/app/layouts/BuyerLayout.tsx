import { PortalShell, type PortalNavItem } from './PortalShell';

const BUYER_NAV_ITEMS: readonly PortalNavItem[] = [
  { to: '/buyer/requests', label: 'Danh sách yêu cầu sỉ', end: true },
  { to: '/buyer/requests/new', label: 'Soạn yêu cầu mới' },
];

export function BuyerLayout() {
  return <PortalShell portalTitle="Cổng Khách mua sỉ" navItems={BUYER_NAV_ITEMS} />;
}
