import { Link } from 'react-router';

const EXPLORE_LINKS = [
  { to: '/map', label: 'Bản đồ làng nghề' },
  { to: '/workshops', label: 'Khám phá xưởng gốm' },
  { to: '/catalog', label: 'Danh mục sản phẩm' },
  { to: '/community', label: 'Tin tức cộng đồng' },
] as const;

const PORTAL_LINKS = [
  { to: '/register', label: 'Đăng ký Khách mua sỉ' },
  { to: '/login', label: 'Đăng nhập hệ thống' },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-terracotta/20 bg-surface text-charcoal">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Link to="/" className="font-brand text-3xl text-terracotta">
            vCraft
          </Link>
          <p className="mt-2 font-serif text-base text-charcoal">Gốm mộc. Đời ấm.</p>
          <p className="mt-2 text-sm text-muted">
            Nền tảng triển lãm số, truy xuất nguồn gốc QR và điều phối đơn đặt gốm mua sỉ làng nghề
            Bát Tràng, Gia Lâm, Hà Nội.
          </p>
        </div>

        <nav aria-label="Khám phá vCraft">
          <p className="font-mono text-xs font-semibold tracking-wider text-muted uppercase">
            Khám phá làng nghề
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {EXPLORE_LINKS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-charcoal/85 hover:text-terracotta">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Kết nối giao dịch">
          <p className="font-mono text-xs font-semibold tracking-wider text-muted uppercase">
            Cổng giao dịch
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {PORTAL_LINKS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-charcoal/85 hover:text-terracotta">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-brand-200 px-4 py-4 text-center text-xs text-muted sm:px-6">
        &copy; 2026 vCraft &mdash; Làng gốm Bát Tràng.
      </div>
    </footer>
  );
}
