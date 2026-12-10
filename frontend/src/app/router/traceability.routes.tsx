import type { RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

export const traceabilityQrRoutes: RouteObject[] = [
  {
    path: '/traceability/:batchCode',
    element: (
      <ComingSoonPage
        screenCode="SCR-PUB-07"
        title="Truy xuất nguồn gốc lô gốm"
        owner="Người B"
      />
    ),
  },
];

export const traceabilityArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/batches',
    element: (
      <ComingSoonPage screenCode="SCR-ART-04" title="Quản lý Lô sản xuất" owner="Người B" />
    ),
  },
  {
    path: '/artisan/batches/:id/stages',
    element: (
      <ComingSoonPage
        screenCode="SCR-ART-05"
        title="Chi tiết & Ghi nhật ký công đoạn"
        owner="Người B"
      />
    ),
  },
  {
    path: '/artisan/batches/:id/qr',
    element: (
      <ComingSoonPage screenCode="SCR-ART-06" title="Thẻ QR Code lô gốm" owner="Người B" />
    ),
  },
];
