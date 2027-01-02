import { lazy } from 'react';
import type { RouteObject } from 'react-router';

const PublicTraceabilityPage = lazy(
  () => import('@/features/traceability/pages/PublicTraceabilityPage'),
);
const ArtisanBatchesPage = lazy(
  () => import('@/features/traceability/pages/ArtisanBatchesPage'),
);
const ArtisanBatchStagesPage = lazy(
  () => import('@/features/traceability/pages/ArtisanBatchStagesPage'),
);
const ArtisanBatchQrPage = lazy(
  () => import('@/features/traceability/pages/ArtisanBatchQrPage'),
);

export const traceabilityQrRoutes: RouteObject[] = [
  {
    path: '/traceability/:batchCode',
    element: <PublicTraceabilityPage />,
  },
];

export const traceabilityArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/batches',
    element: <ArtisanBatchesPage />,
  },
  {
    path: '/artisan/batches/:id/stages',
    element: <ArtisanBatchStagesPage />,
  },
  {
    path: '/artisan/batches/:id/qr',
    element: <ArtisanBatchQrPage />,
  },
];
