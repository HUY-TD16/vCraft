import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  History,
  Pencil,
  Plus,
  QrCode,
  Send,
  Trash2,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { catalogQueryKeys } from '@/features/catalog/api/queryKeys';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN } from '@/lib/formatters';
import { traceabilityQueryKeys } from '../api/queryKeys';
import {
  deleteJournalEntry,
  getArtisanBatch,
  listArtisanBatchJournal,
  publishArtisanBatch,
} from '../api/traceability.api';
import { BatchStatusBadge } from '../components/BatchStatusBadge';
import { ImageLightboxModal, type LightboxImage } from '../components/ImageLightboxModal';
import { JournalEntryFormModal } from '../components/JournalEntryFormModal';
import { JournalHistoryModal } from '../components/JournalHistoryModal';
import type { JournalEntryDto } from '../types/traceability.types';

const JOURNAL_LIMIT = 20;

export default function ArtisanBatchStagesPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntryDto | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<JournalEntryDto | null>(null);
  const [historyEntry, setHistoryEntry] = useState<JournalEntryDto | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

  const batchQuery = useQuery({
    queryKey: traceabilityQueryKeys.artisanBatch(id),
    queryFn: () => getArtisanBatch(id),
    enabled: Boolean(id),
  });

  const journalQuery = useQuery({
    queryKey: traceabilityQueryKeys.artisanBatchJournal(id, page, JOURNAL_LIMIT),
    queryFn: () => listArtisanBatchJournal(id, page, JOURNAL_LIMIT),
    enabled: Boolean(id),
  });

  const publishMutation = useMutation({
    mutationFn: () => publishArtisanBatch(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: traceabilityQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.artisanBatches() });
      showToast('Đã công bố lô gốm! Mã QR truy xuất hiện đã hoạt động công khai.', 'success');
      setPublishConfirmOpen(false);
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể công bố lô gốm. Vui lòng thử lại.',
        'error',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (entryId: string) => deleteJournalEntry(id, entryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: traceabilityQueryKeys.all });
      showToast('Đã xóa mốc công đoạn khỏi lô nháp.', 'success');
      setDeletingEntry(null);
    },
    onError: (err) => {
      showToast(
        err instanceof ApiError ? err.message : 'Không thể xóa mốc công đoạn.',
        'error',
      );
    },
  });

  if (batchQuery.isPending) {
    return <LoadingSpinner label="Đang tải thông tin lô sản xuất..." />;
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

  const batch = batchQuery.data?.data;
  if (!batch) return null;

  const entries = journalQuery.data?.data ?? [];
  const pagination = journalQuery.data?.pagination;
  const totalEntries = pagination?.total_records ?? entries.length;
  const isDraft = batch.status === 'draft';

  const handleRequestPublish = () => {
    if (totalEntries < 1) {
      showToast('Cần có ít nhất 1 mốc công đoạn kèm ảnh minh chứng trước khi công bố lô.', 'warning');
      return;
    }
    setPublishConfirmOpen(true);
  };

  return (
    <div>
      <PageHeader
        title={batch.name}
        description="Ghi nhận từng công đoạn thực tế tại xưởng kèm ảnh hiện trường để minh bạch nguồn gốc mẻ gốm."
        breadcrumbs={[
          { label: 'Tổng quan xưởng', to: '/artisan/dashboard' },
          { label: 'Lô & Nhật ký', to: '/artisan/batches' },
          { label: batch.name },
        ]}
        actions={
          <>
            <Link
              to="/artisan/batches"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-brand-300 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-brand-50"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Danh sách lô</span>
            </Link>
            <Link
              to={`/artisan/batches/${batch.id}/qr`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-cobalt bg-surface px-4 text-sm font-medium text-cobalt hover:bg-blue-50"
            >
              <QrCode size={16} aria-hidden="true" />
              <span>Thẻ QR lô</span>
            </Link>
            <Button
              onClick={() => {
                setEditingEntry(null);
                setFormOpen(true);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Thêm mốc công đoạn</span>
            </Button>
          </>
        }
      />

      <Card className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <BatchStatusBadge status={batch.status} />
            <span className="font-mono text-xs text-muted">Mã QR: {batch.qr_token}</span>
          </div>
          <p className="text-xs text-muted">
            Tạo lúc {formatDateTimeVN(batch.created_at)}
            {batch.published_at
              ? ` • Công bố lúc ${formatDateTimeVN(batch.published_at)}`
              : ' • Chưa công bố công khai'}
          </p>
        </div>

        {isDraft ? (
          <Button
            variant="primary"
            onClick={handleRequestPublish}
            className="bg-celadon hover:opacity-90"
          >
            <Send size={16} aria-hidden="true" />
            <span>Công bố lô gốm</span>
          </Button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>Lô đã công bố — bạn vẫn có thể thêm hoặc sửa mốc (lưu lịch sử tự động).</span>
          </div>
        )}
      </Card>

      {journalQuery.isPending && <LoadingSpinner label="Đang tải nhật ký công đoạn..." />}

      {journalQuery.isError && (
        <ErrorState error={journalQuery.error} onRetry={() => void journalQuery.refetch()} />
      )}

      {!journalQuery.isPending && !journalQuery.isError && entries.length === 0 && (
        <EmptyState
          title="Chưa có mốc công đoạn nào"
          description="Thêm mốc công đoạn đầu tiên kèm ảnh hiện trường để có thể công bố lô và kích hoạt mã QR."
          action={
            <Button
              onClick={() => {
                setEditingEntry(null);
                setFormOpen(true);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Thêm mốc đầu tiên</span>
            </Button>
          }
        />
      )}

      {!journalQuery.isPending && !journalQuery.isError && entries.length > 0 && (
        <>
          <ol className="relative flex flex-col gap-5 border-l-2 border-terracotta/25 pl-5 sm:pl-7">
            {entries.map((entry, idx) => {
              const stepNumber = (page - 1) * JOURNAL_LIMIT + idx + 1;
              return (
                <li key={entry.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[31px] top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 border-terracotta bg-surface font-mono text-xs font-bold text-terracotta sm:-left-[39px]"
                  >
                    {stepNumber}
                  </span>

                  <Card className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-charcoal">
                          {entry.stage}
                        </h2>
                        <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted">
                          <Clock size={13} aria-hidden="true" />
                          <span>Thực hiện: {formatDateTimeVN(entry.performed_at)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setEditingEntry(entry);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Sửa</span>
                        </Button>

                        {!isDraft && (
                          <Button variant="ghost" onClick={() => setHistoryEntry(entry)}>
                            <History size={14} aria-hidden="true" />
                            <span>Lịch sử sửa</span>
                          </Button>
                        )}

                        {isDraft && (
                          <Button variant="destructive" onClick={() => setDeletingEntry(entry)}>
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Xóa</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {entry.notes && (
                      <p className="text-sm leading-relaxed whitespace-pre-line text-charcoal/90">
                        {entry.notes}
                      </p>
                    )}

                    {entry.images.length > 0 && (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                        {entry.images.map((image, imgIdx) => (
                          <button
                            key={image.id}
                            type="button"
                            aria-label={`Xem phóng lớn ảnh ${imgIdx + 1} của mốc ${entry.stage}`}
                            onClick={() =>
                              setLightboxImage({
                                url: image.display_url,
                                alt: `${entry.stage} — ảnh ${imgIdx + 1}`,
                                caption: `${entry.stage} • ${formatDateTimeVN(entry.performed_at)}`,
                              })
                            }
                            className="min-h-[44px] overflow-hidden rounded-xl border border-brand-200 bg-brand-100 transition-transform hover:scale-[1.01] hover:border-terracotta"
                          >
                            <ProtectedImage
                              src={image.thumbnail_url}
                              alt={`${entry.stage} thu nhỏ ${imgIdx + 1}`}
                              className="aspect-square h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ol>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <JournalEntryFormModal
        isOpen={formOpen}
        batchId={batch.id}
        batchStatus={batch.status}
        editing={editingEntry}
        onClose={() => {
          setFormOpen(false);
          setEditingEntry(null);
        }}
      />

      <JournalHistoryModal
        batchId={batch.id}
        entry={historyEntry}
        onClose={() => setHistoryEntry(null)}
        onPreviewImage={setLightboxImage}
      />

      <ImageLightboxModal image={lightboxImage} onClose={() => setLightboxImage(null)} />

      <ConfirmDialog
        isOpen={publishConfirmOpen}
        title="Công bố lô sản xuất"
        description={`Sau khi công bố lô "${batch.name}", trang truy xuất nguồn gốc qua mã QR sẽ mở công khai và không thể đưa về nháp hay xóa mốc nhật ký. Bạn xác nhận công bố?`}
        confirmLabel="Công bố lô gốm"
        confirmVariant="primary"
        isLoading={publishMutation.isPending}
        onConfirm={() => publishMutation.mutate()}
        onCancel={() => setPublishConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEntry)}
        title="Xóa mốc công đoạn"
        description={`Bạn chắc chắn muốn xóa mốc "${deletingEntry?.stage ?? ''}" khỏi lô nháp này?`}
        confirmLabel="Xóa mốc"
        confirmVariant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingEntry) deleteMutation.mutate(deletingEntry.id);
        }}
        onCancel={() => setDeletingEntry(null)}
      />
    </div>
  );
}
