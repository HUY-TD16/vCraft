import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Info,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Link, useParams } from 'react-router';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN } from '@/lib/formatters';
import { traceabilityQueryKeys } from '../api/queryKeys';
import { getArtisanBatch } from '../api/traceability.api';
import { BatchStatusBadge } from '../components/BatchStatusBadge';
import {
  buildPublicTraceFullUrl,
  buildPublicTracePath,
} from '../schemas/traceability.schema';

function triggerDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ArtisanBatchQrPage() {
  const { id = '' } = useParams();
  const { showToast } = useToastContext();

  const [pngDataUrl, setPngDataUrl] = useState<string | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const batchQuery = useQuery({
    queryKey: traceabilityQueryKeys.artisanBatch(id),
    queryFn: () => getArtisanBatch(id),
    enabled: Boolean(id),
  });

  const batch = batchQuery.data?.data;
  const tracePath = batch ? buildPublicTracePath(batch.qr_token) : '';
  const fullTraceUrl = batch ? buildPublicTraceFullUrl(batch.qr_token) : '';

  useEffect(() => {
    if (!fullTraceUrl) return undefined;
    let active = true;
    setQrError(null);

    Promise.all([
      QRCode.toDataURL(fullTraceUrl, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#2b2623', light: '#ffffff' },
      }),
      QRCode.toString(fullTraceUrl, {
        type: 'svg',
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#2b2623', light: '#ffffff' },
      }),
    ])
      .then(([png, svg]) => {
        if (!active) return;
        setPngDataUrl(png);
        setSvgMarkup(svg);
      })
      .catch(() => {
        if (!active) return;
        setQrError('Không thể tạo hình ảnh mã QR. Vui lòng thử tải lại trang.');
      });

    return () => {
      active = false;
    };
  }, [fullTraceUrl]);

  if (batchQuery.isPending) {
    return <LoadingSpinner label="Đang tải thẻ QR lô sản xuất..." />;
  }

  if (batchQuery.isError) {
    if (batchQuery.error instanceof ApiError && batchQuery.error.status === 404) {
      return (
        <section className="mx-auto max-w-lg rounded-2xl border border-brand-200 bg-surface p-8 text-center shadow-xs">
          <p className="font-mono text-sm font-semibold text-terracotta">404</p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-charcoal">
            Không tìm thấy lô sản xuất
          </h1>
          <p className="mt-2 text-sm text-muted">
            Lô gốm không tồn tại hoặc không thuộc quyền quản lý của xưởng bạn.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              to="/artisan/batches"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-terracotta px-5 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Quay lại danh sách lô</span>
            </Link>
          </div>
        </section>
      );
    }
    return <ErrorState error={batchQuery.error} onRetry={() => void batchQuery.refetch()} />;
  }

  if (!batch) return null;

  const safeTokenSlug = batch.qr_token.replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleDownloadPng = () => {
    if (!pngDataUrl) return;
    triggerDownload(pngDataUrl, `vcraft-qr-lo-${batch.id}-${safeTokenSlug}.png`);
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `vcraft-qr-lo-${batch.id}-${safeTokenSlug}.svg`);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullTraceUrl);
      setCopied(true);
      showToast('Đã sao chép liên kết truy xuất QR.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Không thể sao chép tự động. Vui lòng chọn và sao chép liên kết thủ công.', 'warning');
    }
  };

  return (
    <div>
      <PageHeader
        title={`Thẻ QR: ${batch.name}`}
        description="Tải ảnh mã QR định dạng PNG hoặc SVG để in tem dán lên các sản phẩm thuộc lô gốm này."
        breadcrumbs={[
          { label: 'Tổng quan xưởng', to: '/artisan/dashboard' },
          { label: 'Lô & Nhật ký', to: '/artisan/batches' },
          { label: batch.name, to: `/artisan/batches/${batch.id}/stages` },
          { label: 'Thẻ QR' },
        ]}
        actions={
          <Link
            to={`/artisan/batches/${batch.id}/stages`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-brand-300 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-brand-50"
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>Quay lại nhật ký lô</span>
          </Link>
        }
      />

      {batch.status === 'draft' && (
        <div
          role="alert"
          className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ochre" />
            <p>
              <strong>Lô gốm đang ở trạng thái Nháp.</strong> Mã QR này đã được cấp ổn định cho lô,
              nhưng khách quét QR sẽ chỉ xem được nội dung sau khi bạn công bố lô gốm.
            </p>
          </div>
          <Link
            to={`/artisan/batches/${batch.id}/stages`}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-terracotta px-4 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
          >
            Đi tới công bố lô
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="flex flex-col items-center gap-4 text-center lg:col-span-5">
          <div className="flex items-center gap-2">
            <BatchStatusBadge status={batch.status} />
            <span className="font-mono text-xs text-muted">Lô #{batch.id}</span>
          </div>

          <h2 className="font-serif text-xl font-semibold text-charcoal">{batch.name}</h2>

          <div className="flex h-64 w-64 items-center justify-center rounded-2xl border border-brand-200 bg-white p-3 shadow-xs">
            {qrError ? (
              <p role="alert" className="text-xs text-kiln-red">
                {qrError}
              </p>
            ) : pngDataUrl ? (
              <img
                src={pngDataUrl}
                alt={`Mã QR truy xuất lô ${batch.name}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-muted">Đang tạo mã QR...</span>
            )}
          </div>

          <p className="font-mono text-xs break-all text-muted">{batch.qr_token}</p>

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button
              variant="primary"
              disabled={!pngDataUrl}
              onClick={handleDownloadPng}
              className="flex-1"
            >
              <Download size={16} aria-hidden="true" />
              <span>Tải PNG (in tem)</span>
            </Button>
            <Button
              variant="secondary"
              disabled={!svgMarkup}
              onClick={handleDownloadSvg}
              className="flex-1"
            >
              <Download size={16} aria-hidden="true" />
              <span>Tải SVG (vector)</span>
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card className="flex flex-col gap-4">
            <h2 className="font-serif text-lg font-semibold text-charcoal">
              Thông tin liên kết truy xuất
            </h2>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium tracking-wide text-muted uppercase">
                Địa chỉ trang truy xuất công khai
              </span>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="flex-1 rounded-lg border border-brand-200 bg-porcelain px-3 py-2.5 font-mono text-xs break-all text-charcoal">
                  {fullTraceUrl}
                </code>
                <Button variant="secondary" onClick={() => void handleCopyLink()} className="shrink-0">
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
                </Button>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-3 border-t border-brand-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Mã QR ổn định</dt>
                <dd className="mt-0.5 font-mono font-medium text-charcoal">{batch.qr_token}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Ngày công bố</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {batch.published_at ? formatDateTimeVN(batch.published_at) : 'Chưa công bố'}
                </dd>
              </div>
            </dl>

            {batch.status === 'published' && (
              <div className="border-t border-brand-100 pt-4">
                <Link
                  to={tracePath}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-celadon px-4 text-sm font-medium text-porcelain hover:opacity-90"
                >
                  <ExternalLink size={16} aria-hidden="true" />
                  <span>Mở trang truy xuất công khai</span>
                </Link>
              </div>
            )}
          </Card>

          <Card className="border-cobalt/20 bg-blue-50/40">
            <div className="flex items-start gap-3">
              <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-cobalt" />
              <div className="flex flex-col gap-1.5 text-sm text-charcoal/90">
                <h3 className="font-semibold text-charcoal">Lưu ý sử dụng tem QR</h3>
                <p>
                  Mã QR này phục vụ truy xuất câu chuyện làm nghề và nhật ký công đoạn mộc do hộ
                  sản xuất tự công bố và chịu trách nhiệm, <strong>không thay thế chứng nhận kiểm định chất lượng</strong>.
                </p>
                <p className="text-xs text-muted">
                  Tất cả sản phẩm gắn vào cùng lô này dùng chung một mã QR ổn định. Các lần cập
                  nhật nhật ký sau công bố không làm thay đổi địa chỉ QR.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
