import { lazy } from 'react';
import type { RouteObject } from 'react-router';

const CatalogListPage = lazy(
  () => import('@/features/catalog/pages/CatalogListPage'),
);
const ProductDetailPage = lazy(
  () => import('@/features/catalog/pages/ProductDetailPage'),
);
const ArtisanProductsPage = lazy(
  () => import('@/features/catalog/pages/ArtisanProductsPage'),
);
const AdminCategoriesPage = lazy(
  () => import('@/features/catalog/admin/pages/AdminCategoriesPage'),
);

export const catalogPublicRoutes: RouteObject[] = [
  {
    path: '/catalog',
    element: <CatalogListPage />,
  },
  {
    path: '/catalog/:id',
    element: <ProductDetailPage />,
  },
];

export const catalogArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/products',
    element: <ArtisanProductsPage />,
  },
];

export const catalogAdminRoutes: RouteObject[] = [
  {
    path: '/admin/categories',
    element: <AdminCategoriesPage />,
  },
];
