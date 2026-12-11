import { lazy } from 'react';
import type { RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

const AdminCategoriesPage = lazy(
  () => import('@/features/catalog/admin/pages/AdminCategoriesPage'),
);

export const catalogPublicRoutes: RouteObject[] = [
  {
    path: '/catalog',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-05" title="Danh mục sản phẩm gốm" owner="Người B" />
    ),
  },
  {
    path: '/catalog/:id',
    element: (
      <ComingSoonPage screenCode="SCR-PUB-06" title="Chi tiết sản phẩm" owner="Người B" />
    ),
  },
];

export const catalogArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/products',
    element: (
      <ComingSoonPage screenCode="SCR-ART-03" title="Quản lý sản phẩm xưởng" owner="Người B" />
    ),
  },
];

export const catalogAdminRoutes: RouteObject[] = [
  {
    path: '/admin/categories',
    element: <AdminCategoriesPage />,
  },
];
