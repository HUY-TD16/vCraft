import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, User } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { formatDateTimeVN } from '@/lib/formatters';
import { traceabilityQueryKeys } from '../api/queryKeys';
import { listJournalEntryHistory } from '../api/traceability.api';
import type { JournalEntryDto } from '../types/traceability.types';
import type { LightboxImage } from './ImageLightboxModal';

export interface JournalHistoryModalProps {
  readonly batchId: string;
  readonly entry: JournalEntryDto | null;
  readonly onClose: () => void;
  readonly onPreviewImage: (image: LightboxImage) => void;
}

const HISTORY_LIMIT = 10;

export function JournalHistoryModal({
  batchId,
  entry,
  onClose,
  onPreviewImage,
}: JournalHistoryModalProps) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [entry?.id]);

  const entryId = entry?.id ?? '';

  const historyQuery = useQuery({
    queryKey: traceabilityQueryKeys.journalHistory(batchId, entryId, page, HISTORY_LIMIT),
    queryFn: () => listJournalEntryHistory(batchId, entryId, page, HISTORY_LIMIT),
    enabled: Boolean(entry),
  });

  const records = historyQuery.data?.data ?? [];
  const pagination = historyQuery.data?.pagination;

  return (
    <Modal
      isOpen={Boolean(entry)}
      title={entry ? `Lịch sử sửa: ${entry.stage}` : 'Lịch sử chỉnh sửa mốc'}
      onClose={onClose}
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      {historyQuery.isPending && <LoadingSpinner label="Đang tải lịch sử chỉnh sửa..." />}

      {historyQuery.isError && (
        <ErrorState error={historyQuery.error} onRetry={() => void historyQuery.refetch()} />
      )}

      {!historyQuery.isPending && !historyQuery.isError && records.length === 0 && (
        <EmptyState
          title="Chưa có bản ghi chỉnh sửa nào"
          description="Mốc nhật ký này chưa từng bị sửa đổi sau khi lô được công bố."
        />
      )}

      {!historyQuery.isPending && !historyQuery.isError && records.length > 0 && (
        <div className="flex flex-col gap-4">
          <ol className="flex flex-col gap-4">
            {records.map((record) => (
              <li
                key={record.id}
                className="rounded-xl border border-brand-200 bg-porcelain p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200 pb-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5 font-medium text-charcoal">
                    <User size={13} aria-hidden="true" />
                    <span>{record.edited_by.display_name || `Tài khoản #${record.edited_by.id}`}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} aria-hidden="true" />
                    <span>Sửa lúc {formatDateTimeVN(record.edited_at)}</span>
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-1.5 text-sm">
                  <p className="font-semibold text-charcoal">{record.prev_stage}</p>
                  <p className="text-xs text-muted">
                    Thời điểm thực hiện trước sửa: {formatDateTimeVN(record.prev_performed_at)}
                  </p>
                  {record.prev_notes ? (
                    <p className="mt-1 text-sm whitespace-pre-line text-charcoal/90">
                      {record.prev_notes}
                    </p>
                  ) : (
                    <p className="text-xs italic text-muted">Không có ghi chú.</p>
                  )}
                </div>

                {record.images.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-xs font-medium text-muted">
                      Ảnh trước khi sửa ({record.images.length} ảnh)
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {record.images.map((image, idx) => (
                        <button
                          key={image.id}
                          type="button"
                          onClick={() =>
                            onPreviewImage({
                              url: image.display_url,
                              alt: `${record.prev_stage} — ảnh lịch sử ${idx + 1}`,
                              caption: `${record.prev_stage} (Lịch sử sửa lúc ${formatDateTimeVN(record.edited_at)})`,
                            })
                          }
                          className="min-h-[44px] overflow-hidden rounded-lg border border-brand-200 bg-brand-100 hover:border-terracotta"
                        >
                          <ProtectedImage
                            src={image.thumbnail_url}
                            alt={`Ảnh lịch sử ${idx + 1}`}
                            className="aspect-square h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </Modal>
  );
}
