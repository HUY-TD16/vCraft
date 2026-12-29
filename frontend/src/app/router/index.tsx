import { Suspense, lazy, useMemo } from 'react';
import { Link, RouterProvider, createBrowserRouter, type RouteObject } from 'react-router';
import { AdminLayout } from '@/app/layouts/AdminLayout';
import { ArtisanLayout } from '@/app/layouts/ArtisanLayout';
import { BuyerLayout } from '@/app/layouts/BuyerLayout';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { ProtectedRoute } from '@/app/providers/ProtectedRoute';
import { authPublicRoutes } from './auth.routes';
import { catalogAdminRoutes, catalogArtisanRoutes, catalogPublicRoutes } from './catalog.routes';
import { communityAdminRoutes, communityPublicRoutes } from './community.routes';
import { traceabilityArtisanRoutes, traceabilityQrRoutes } from './traceability.routes';
import { tradingAdminRoutes, tradingArtisanRoutes, tradingBuyerRoutes } from './trading.routes';
import {
  workshopsAdminRoutes,
  workshopsArtisanRoutes,
  workshopsPublicRoutes,
} from './workshops.routes';

const HomePage = lazy(() => import('@/features/home/pages/HomePage'));

function HomeFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-marble text-porcelain">
      <span>Đang tải không gian gốm 3D vCraft…</span>
    </div>
  );
}

function RouteErrorFallback() {
  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-porcelain px-4 text-charcoal"
    >
      <div className="w-full max-w-md rounded-xl border border-brand-200 bg-surface p-6 text-center shadow-sm">
        <h1 className="font-serif text-2xl font-semibold text-charcoal">
          Không thể hiển thị trang này
        </h1>
        <p className="mt-2 text-sm text-muted">
          Đã có lỗi xảy ra khi tải dữ liệu tuyến đường. Vui lòng thử lại hoặc quay về Trang chủ.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
          >
            Về Trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-lg rounded-xl border border-brand-200 bg-surface p-6 text-center shadow-sm">
      <p className="font-mono text-sm font-semibold text-terracotta">404</p>
      <h1 className="mt-2 font-serif text-2xl font-semibold text-charcoal">Không tìm thấy trang</h1>
      <p className="mt-2 text-sm text-muted">
        Đường dẫn bạn truy cập không tồn tại hoặc nội dung không khả dụng.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
        >
          Về Trang chủ
        </Link>
      </div>
    </section>
  );
}

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteErrorFallback />,
    element: (
      <Suspense fallback={<HomeFallback />}>
        <HomePage />
      </Suspense>
    ),
  },
  {
    element: <PublicLayout compactHeader />,
    errorElement: <RouteErrorFallback />,
    children: traceabilityQrRoutes,
  },
  ...authPublicRoutes.map((route) => ({
    ...route,
    errorElement: <RouteErrorFallback />,
  })),
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorFallback />,
    children: [
      ...workshopsPublicRoutes,
      ...catalogPublicRoutes,
      ...communityPublicRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: (
      <ProtectedRoute allowedRoles={['buyer']}>
        <BuyerLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorFallback />,
    children: tradingBuyerRoutes,
  },
  {
    element: (
      <ProtectedRoute allowedRoles={['artisan']}>
        <ArtisanLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorFallback />,
    children: [
      ...workshopsArtisanRoutes,
      ...catalogArtisanRoutes,
      ...traceabilityArtisanRoutes,
      ...tradingArtisanRoutes,
    ],
  },
  {
    element: (
      <ProtectedRoute allowedRoles={['admin']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorFallback />,
    children: [
      ...workshopsAdminRoutes,
      ...catalogAdminRoutes,
      ...communityAdminRoutes,
      ...tradingAdminRoutes,
    ],
  },
];

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-porcelain text-sm text-muted">
      Đang tải trang…
    </div>
  );
}

export function AppRouter() {
  const router = useMemo(
    () => (typeof window !== 'undefined' ? createBrowserRouter(appRoutes) : null),
    [],
  );

  if (!router) return null;

  return (
    <Suspense fallback={<PageFallback />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
