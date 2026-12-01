import { Instagram } from 'lucide-react';

export interface HomeFooterProps {
  readonly onNavigateHash: (href: string) => void;
  readonly onOpenBriefModal: () => void;
  readonly onShowToast: (label: string) => void;
}

function BrandWordmark() {
  return <span className="brand-wordmark">vCraft</span>;
}

const SHOP_LINKS = [
  'Tất cả sản phẩm',
  'Bát & đĩa',
  'Tách & ấm trà',
  'Bình & lọ hoa',
  'Gốm làm quà',
] as const;

const HELP_LINKS = [
  'Hướng dẫn mua hàng',
  'Vận chuyển & đổi trả',
  'Chăm sóc gốm',
  'Câu hỏi thường gặp',
] as const;

const LEGAL_LINKS = ['Chính sách bảo mật', 'Điều khoản sử dụng', 'VI / EN'] as const;

export function HomeFooter({
  onNavigateHash,
  onOpenBriefModal,
  onShowToast,
}: HomeFooterProps) {
  return (
    <footer className="site-footer" id="site-footer">
      <div className="footer-inner">
        <div className="footer-col footer-col--brand">
          <a
            href="#the-practice"
            className="footer-brand-logo"
            data-nav-link
            aria-label="vCraft — Về đầu trang"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#the-practice');
            }}
          >
            vCraft
          </a>

          <p className="footer-tagline">Gốm mộc. Đời ấm.</p>

          <div className="footer-meta">
            <p>
              Xưởng <BrandWordmark /> · Bát Tràng, Gia Lâm, Hà Nội
            </p>
            <p>Thứ Hai – Thứ Bảy · 9:00 – 17:30</p>
            <p>
              <a href="tel:0902682018">090 268 2018</a> ·{' '}
              <a href="mailto:chao@vcraft.vn">chao@vcraft.vn</a>
            </p>
          </div>

          <div className="footer-social" aria-label="Mạng xã hội vCraft">
            <button
              type="button"
              className="footer-social-link footer-social-link--icon"
              aria-label="Instagram"
              onClick={() => onShowToast('Instagram')}
            >
              <Instagram size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="footer-social-link"
              onClick={() => onShowToast('Facebook')}
            >
              Facebook
            </button>
            <button
              type="button"
              className="footer-social-link"
              onClick={() => onShowToast('Pinterest')}
            >
              Pinterest
            </button>
          </div>
        </div>

        <nav className="footer-col" aria-label="Ghé cửa hàng">
          <p className="footer-heading-mono">GHÉ CỬA HÀNG</p>
          <ul className="footer-links">
            {SHOP_LINKS.map((label) => (
              <li key={label}>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => onShowToast(label)}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="footer-col" aria-label="vCraft có thể giúp">
          <p className="footer-heading-mono">
            <BrandWordmark /> CÓ THỂ GIÚP
          </p>
          <ul className="footer-links">
            {HELP_LINKS.map((label) => (
              <li key={label}>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => onShowToast(label)}
                >
                  {label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={onOpenBriefModal}
              >
                Liên hệ với <BrandWordmark />
              </button>
            </li>
          </ul>
        </nav>

        <nav className="footer-col" aria-label="Kết nối với vCraft">
          <p className="footer-heading-mono">
            KẾT NỐI VỚI <BrandWordmark />
          </p>
          <ul className="footer-links">
            <li>
              <a
                href="#point-of-view"
                data-nav-link
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateHash('#point-of-view');
                }}
              >
                Chuyện của <BrandWordmark />
              </a>
            </li>
            <li>
              <a
                href="#selected-work"
                data-nav-link
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateHash('#selected-work');
                }}
              >
                Góc cảm hứng
              </a>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={onOpenBriefModal}
              >
                Hợp tác &amp; đặt gốm riêng
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onShowToast('Đến thăm xưởng')}
              >
                Đến thăm xưởng
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onShowToast('Nhắn vCraft qua Zalo')}
              >
                Nhắn <BrandWordmark /> qua Zalo
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <div className="footer-bottom">
        <p className="footer-bottom-copy">
          &copy; 2026 <BrandWordmark /> Gốm. Được làm bằng sự chậm rãi và lòng yêu nghề.
        </p>
        <div className="footer-legal">
          {LEGAL_LINKS.map((label) => (
            <button
              key={label}
              type="button"
              className="footer-legal-btn"
              onClick={() => onShowToast(label)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
