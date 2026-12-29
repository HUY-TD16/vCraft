import { lazy } from 'react';
import type { RouteObject } from 'react-router';

const CommunityListPage = lazy(
  () => import('@/features/community/public/pages/CommunityListPage'),
);
const CommunityDetailPage = lazy(
  () => import('@/features/community/public/pages/CommunityDetailPage'),
);
const AdminCommunityPage = lazy(
  () => import('@/features/community/admin/pages/AdminCommunityPage'),
);

export const communityPublicRoutes: RouteObject[] = [
  {
    path: '/community',
    element: <CommunityListPage />,
  },
  {
    path: '/community/:id',
    element: <CommunityDetailPage />,
  },
];

export const communityAdminRoutes: RouteObject[] = [
  {
    path: '/admin/community',
    element: <AdminCommunityPage />,
  },
];
