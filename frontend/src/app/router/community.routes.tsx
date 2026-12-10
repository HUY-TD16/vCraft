import type { RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

export const communityPublicRoutes: RouteObject[] = [
  {
    path: '/community',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-08" title="Tin tức cộng đồng" owner="Người A" />
    ),
  },
  {
    path: '/community/:id',
    element: (
      <ComingSoonPage
        screenCode="SCR-PUB-09"
        title="Chi tiết bài viết tin tức"
        owner="Người A"
      />
    ),
  },
];

export const communityAdminRoutes: RouteObject[] = [
  {
    path: '/admin/community',
    element: (
      <ComingSoonPage
        screenCode="SCR-ADM-07"
        title="Quản lý tin tức cộng đồng"
        owner="Người A"
      />
    ),
  },
];
