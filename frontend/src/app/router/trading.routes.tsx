import type { RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

export const tradingBuyerRoutes: RouteObject[] = [
  {
    path: '/buyer/requests',
    element: (
      <ComingSoonPage screenCode="SCR-BUY-01" title="Danh sách yêu cầu mua sỉ" owner="Người C" />
    ),
  },
  {
    path: '/buyer/requests/new',
    element: (
      <ComingSoonPage screenCode="SCR-BUY-02" title="Soạn thảo yêu cầu báo giá" owner="Người C" />
    ),
  },
  {
    path: '/buyer/requests/:id/edit',
    element: (
      <ComingSoonPage screenCode="SCR-BUY-02" title="Chỉnh sửa nháp yêu cầu" owner="Người C" />
    ),
  },
  {
    path: '/buyer/requests/:id',
    element: (
      <ComingSoonPage
        screenCode="SCR-BUY-03"
        title="Chi tiết & Phòng chào giá"
        owner="Người C"
      />
    ),
  },
  {
    path: '/buyer/requests/:id/tracking',
    element: (
      <ComingSoonPage
        screenCode="SCR-BUY-05"
        title="Theo dõi tiến độ & Xác nhận nhận hàng"
        owner="Người C"
      />
    ),
  },
];

export const tradingArtisanRoutes: RouteObject[] = [
  {
    path: '/artisan/quotes/inbox',
    element: (
      <ComingSoonPage screenCode="SCR-ART-07" title="Yêu cầu báo giá đến" owner="Người C" />
    ),
  },
  {
    path: '/artisan/quotes/:requestId',
    element: (
      <ComingSoonPage screenCode="SCR-ART-08" title="Soạn & Quản lý báo giá" owner="Người C" />
    ),
  },
  {
    path: '/artisan/allocations',
    element: (
      <ComingSoonPage
        screenCode="SCR-ART-09"
        title="Quản lý phần việc sản xuất"
        owner="Người C"
      />
    ),
  },
];

export const tradingAdminRoutes: RouteObject[] = [
  {
    path: '/admin/dashboard',
    element: (
      <ComingSoonPage screenCode="SCR-ADM-01" title="Bảng điều hành làng nghề" owner="Người C" />
    ),
  },
  {
    path: '/admin/quote-requests',
    element: (
      <ComingSoonPage screenCode="SCR-ADM-05" title="Danh sách đơn mua sỉ" owner="Người C" />
    ),
  },
  {
    path: '/admin/quote-requests/:id',
    element: (
      <ComingSoonPage
        screenCode="SCR-ADM-05"
        title="Chi tiết đơn & Xử lý ngoại lệ"
        owner="Người C"
      />
    ),
  },
  {
    path: '/admin/audit-logs',
    element: (
      <ComingSoonPage
        screenCode="SCR-ADM-08"
        title="Tra cứu lịch sử & Kiểm toán"
        owner="Người C"
      />
    ),
  },
];
