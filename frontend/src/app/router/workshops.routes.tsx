import { lazy } from 'react';
import type { RouteObject } from 'react-router';

const VillageMapPage = lazy(
  () => import('@/features/workshops/public/pages/VillageMapPage'),
);
const WorkshopsListPage = lazy(
  () => import('@/features/workshops/public/pages/WorkshopsListPage'),
);
const WorkshopDetailPage = lazy(
  () => import('@/features/workshops/public/pages/WorkshopDetailPage'),
);
const ArtisanDashboardPage = lazy(
  () => import('@/features/workshops/artisan/pages/ArtisanDashboardPage'),
);
const ArtisanProfilePage = lazy(
  () => import('@/features/workshops/artisan/pages/ArtisanProfilePage'),
);
const AdminArtisansPage = lazy(
  () => import('@/features/workshops/admin/pages/AdminArtisansPage'),
);

export const workshopsPublicRoutes: RouteObject[] = [
  {
    path: '/map',
    element: <VillageMapPage />,
  },
  {
    path: '/workshops',
    element: <WorkshopsListPage />,
  },
  {
    path: '/workshops/:id',
    element: <WorkshopDetailPage />,
  },
];

export const workshopsArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/dashboard',
    element: <ArtisanDashboardPage />,
  },
  {
    path: '/artisan/profile',
    element: <ArtisanProfilePage />,
  },
];

export const workshopsAdminRoutes: RouteObject[] = [
  {
    path: '/admin/artisans',
    element: <AdminArtisansPage />,
  },
];
