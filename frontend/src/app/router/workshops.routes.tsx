import type { RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

export const workshopsPublicRoutes: RouteObject[] = [
  {
    path: '/map',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-02" title="Bản đồ số làng nghề" owner="Người A" />
    ),
  },
  {
    path: '/workshops',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-03" title="Khám phá xưởng gốm" owner="Người A" />
    ),
  },
  {
    path: '/workshops/:id',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-04" title="Chi tiết hồ sơ xưởng" owner="Người A" />
    ),
  },
];

export const workshopsArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/dashboard',
    element: (
      <ComingSoonPage screenCode="SCR-ART-01" title="Tổng quan xưởng gốm" owner="Người A" />
    ),
  },
  {
    path: '/artisan/profile',
    element: (
      <ComingSoonPage screenCode="SCR-ART-02" title="Quản lý thông tin xưởng" owner="Người A" />
    ),
  },
];

export const workshopsAdminRoutes: RouteObject[] = [
  {
    path: '/admin/artisans',
    element: (
      <ComingSoonPage screenCode="SCR-ADM-02" title="Quản lý danh sách hộ gốm" owner="Người A" />
    ),
  },
];
