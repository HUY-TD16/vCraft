import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { cn } from '@/lib/cn';
import { formatDateTimeVN } from '@/lib/formatters';
import {
  DEFAULT_MAX_IMAGES_BY_CONTEXT,
  MEDIA_ACCEPT_ATTRIBUTE,
  MEDIA_UPLOAD_MAX_CONCURRENCY,
  formatUploadErrorMessage,
  toMediaImageItem,
  uploadMediaImage,
  validateImageFile,
  type MediaContextType,
  type MediaImageItem,
} from './media-upload';

interface UploadQueueItem {
  readonly localId: string;
  readonly file: File;
  readonly fileName: string;
  readonly status: 'queued' | 'uploading' | 'processing' | 'error';
  readonly percent: number;
  readonly errorMessage?: string;
}

export interface FileUploadProps {
  readonly contextType: MediaContextType;
  readonly contextId?: string | null;
  readonly targetWorkshopId?: string;
  readonly initialWorkshopKey?: string;
  readonly value: readonly MediaImageItem[];
  readonly onChange: (nextImages: MediaImageItem[]) => void;
  readonly maxFiles?: number;
  readonly disabled?: boolean;
  readonly label?: string;
  readonly required?: boolean;
  readonly hint?: string;
  readonly error?: string;
  readonly className?: string;
  readonly onUploadingChange?: (isUploading: boolean) => void;
  readonly selectedPrimaryId?: string | null;
  readonly onSelectPrimary?: (imageId: string) => void;
  readonly primaryLabel?: string;
  readonly uploader?: typeof uploadMediaImage;
}

function createLocalUploadId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `upload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function FileUpload({
  contextType,
  contextId = null,
  targetWorkshopId,
  initialWorkshopKey,
  value,
  onChange,
  maxFiles,
  disabled = false,
  label,
  required = false,
  hint,
  error,
  className,
  onUploadingChange,
  selectedPrimaryId,
  onSelectPrimary,
  primaryLabel = 'Ảnh đại diện',
  uploader = uploadMediaImage,
}: FileUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef<readonly MediaImageItem[]>(value);
  valueRef.current = value;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const uploaderRef = useRef(uploader);
  uploaderRef.current = uploader;

  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const mountedRef = useRef(true);

  const [queue, setQueue] = useState<readonly UploadQueueItem[]>([]);
  const queueRef = useRef<readonly UploadQueueItem[]>(queue);
  queueRef.current = queue;
  const [notice, setNotice] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const effectiveMaxFiles = maxFiles ?? DEFAULT_MAX_IMAGES_BY_CONTEXT[contextType];
  const hasUploadTarget = Boolean(targetWorkshopId || initialWorkshopKey);
  const activeCount = queue.filter(
    (item) =>
      item.status === 'queued' || item.status === 'uploading' || item.status === 'processing',
  ).length;
  const isUploading = activeCount > 0;
  const occupiedSlots = value.length + queue.length;
  const remainingSlots = Math.max(0, effectiveMaxFiles - occupiedSlots);
  const canAddMore = !disabled && hasUploadTarget && remainingSlots > 0;
  const hasPendingImages = value.some((item) => item.isPending);
  const earliestPendingExpiry = value
    .filter((item) => item.isPending && item.unattached_expires_at)
    .map((item) => item.unattached_expires_at as string)
    .sort()[0];

  useEffect(() => {
    mountedRef.current = true;
    const controllers = controllersRef.current;
    return () => {
      mountedRef.current = false;
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  const startSingleUpload = useCallback(
    async (item: UploadQueueItem) => {
      const controller = new AbortController();
      controllersRef.current.set(item.localId, controller);

      setQueue((prev) =>
        prev.map((entry) =>
          entry.localId === item.localId
            ? { ...entry, status: 'uploading', percent: 0, errorMessage: undefined }
            : entry,
        ),
      );

      try {
        const dto = await uploaderRef.current({
          file: item.file,
          contextType,
          contextId,
          targetWorkshopId,
          initialWorkshopKey,
          signal: controller.signal,
          onProgress: ({ phase, percent }) => {
            if (!mountedRef.current) return;
            setQueue((prev) =>
              prev.map((entry) =>
                entry.localId === item.localId
                  ? { ...entry, status: phase, percent }
                  : entry,
              ),
            );
          },
        });

        if (!mountedRef.current) return;

        const uploadedItem = toMediaImageItem(dto);
        setQueue((prev) => prev.filter((entry) => entry.localId !== item.localId));

        if (!valueRef.current.some((existing) => existing.id === uploadedItem.id)) {
          const nextValue = [...valueRef.current, uploadedItem];
          valueRef.current = nextValue;
          onChangeRef.current(nextValue);
        }
      } catch (err) {
        if (!mountedRef.current || isAbortError(err)) return;
        const message = formatUploadErrorMessage(err);
        setQueue((prev) =>
          prev.map((entry) =>
            entry.localId === item.localId
              ? { ...entry, status: 'error', errorMessage: message }
              : entry,
          ),
        );
      } finally {
        controllersRef.current.delete(item.localId);
      }
    },
    [contextId, contextType, initialWorkshopKey, targetWorkshopId],
  );

  useEffect(() => {
    if (!hasUploadTarget) return;
    const inFlightCount = queue.filter(
      (item) => item.status === 'uploading' || item.status === 'processing',
    ).length;
    const availableSlots = MEDIA_UPLOAD_MAX_CONCURRENCY - inFlightCount;
    if (availableSlots <= 0) return;

    const nextItems = queue.filter((item) => item.status === 'queued').slice(0, availableSlots);
    for (const item of nextItems) {
      void startSingleUpload(item);
    }
  }, [hasUploadTarget, queue, startSingleUpload]);

  const enqueueFiles = useCallback(
    (incomingFiles: readonly File[]) => {
      if (disabled || !hasUploadTarget || incomingFiles.length === 0) return;

      setNotice(null);
      const currentOccupied = valueRef.current.length + queueRef.current.length;
      const available = Math.max(0, effectiveMaxFiles - currentOccupied);

      if (available <= 0) {
        setNotice(`Đã đạt giới hạn tối đa ${effectiveMaxFiles} ảnh.`);
        return;
      }

      const acceptedFiles = incomingFiles.slice(0, available);
      const droppedCount = incomingFiles.length - acceptedFiles.length;
      if (droppedCount > 0) {
        setNotice(
          `Chỉ nhận thêm tối đa ${available} ảnh (giới hạn ${effectiveMaxFiles} ảnh). Đã bỏ qua ${droppedCount} tệp thừa.`,
        );
      }

      const nextEntries: UploadQueueItem[] = acceptedFiles.map((file) => {
        const validationError = validateImageFile(file);
        return {
          localId: createLocalUploadId(),
          file,
          fileName: file.name || 'anh-tai-len',
          status: validationError ? 'error' : 'queued',
          percent: 0,
          errorMessage: validationError ?? undefined,
        };
      });

      const updatedQueue = [...queueRef.current, ...nextEntries];
      queueRef.current = updatedQueue;
      setQueue(updatedQueue);
    },
    [disabled, effectiveMaxFiles, hasUploadTarget],
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    enqueueFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (canAddMore) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    if (!canAddMore) return;
    const files = Array.from(event.dataTransfer.files);
    enqueueFiles(files);
  };

  const handleRemoveUploaded = (imageId: string) => {
    if (disabled) return;
    setNotice(null);
    const nextValue = valueRef.current.filter((item) => item.id !== imageId);
    valueRef.current = nextValue;
    onChangeRef.current(nextValue);
  };

  const handleRemoveQueued = (localId: string) => {
    const controller = controllersRef.current.get(localId);
    if (controller) {
      controller.abort();
      controllersRef.current.delete(localId);
    }
    setQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleRetryQueued = (localId: string) => {
    if (disabled || !hasUploadTarget) return;
    setQueue((prev) =>
      prev.map((item) => {
        if (item.localId !== localId) return item;
        const validationError = validateImageFile(item.file);
        if (validationError) {
          return { ...item, status: 'error', errorMessage: validationError };
        }
        return { ...item, status: 'queued', percent: 0, errorMessage: undefined };
      }),
    );
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {label && (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor={inputId} className="text-sm font-medium text-charcoal">
            {label}
            {required && (
              <span aria-hidden="true" className="ml-0.5 text-kiln-red">
                *
              </span>
            )}
          </label>
          <span className="font-mono text-xs text-muted">
            {value.length}/{effectiveMaxFiles} ảnh
          </span>
        </div>
      )}

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'rounded-xl border-2 border-dashed p-4 transition-colors',
          isDragOver
            ? 'border-terracotta bg-terracotta/5'
            : error
              ? 'border-kiln-red/60 bg-rose-50/40'
              : 'border-brand-300 bg-brand-50/60',
          !canAddMore && 'opacity-70',
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={MEDIA_ACCEPT_ATTRIBUTE}
          multiple={effectiveMaxFiles > 1}
          disabled={!canAddMore}
          onChange={handleFileChange}
          className="sr-only"
        />

        <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-terracotta shadow-xs"
            >
              <ImagePlus size={20} />
            </span>
            <div>
              <p className="text-sm font-medium text-charcoal">
                {remainingSlots > 0
                  ? 'Kéo thả ảnh vào đây hoặc chọn từ thiết bị'
                  : `Đã đạt giới hạn tối đa ${effectiveMaxFiles} ảnh`}
              </p>
              <p className="text-xs text-muted">
                Hỗ trợ JPG, PNG, WebP &bull; Tối đa 5 MiB/ảnh &bull; Tối đa {effectiveMaxFiles} ảnh
                {!label ? ` (${value.length}/${effectiveMaxFiles})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!canAddMore}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-cobalt bg-surface px-4 py-2 text-sm font-medium text-cobalt transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload size={16} aria-hidden="true" />
            <span>Chọn ảnh</span>
          </button>
        </div>
      </div>

      {!hasUploadTarget && (
        <p role="alert" className="text-xs text-ochre">
          Chưa xác định phạm vi tải ảnh của xưởng. Vui lòng thử tải lại trang hoặc tạo phiên tải ảnh
          trước khi chọn tệp.
        </p>
      )}

      {notice && (
        <p role="status" className="text-xs font-medium text-ochre">
          {notice}
        </p>
      )}

      {error ? (
        <p role="alert" className="text-xs text-kiln-red">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}

      {queue.length > 0 && (
        <ul aria-label="Tiến trình tải ảnh" className="flex flex-col gap-2">
          {queue.map((item) => (
            <li
              key={item.localId}
              className={cn(
                'rounded-lg border p-3 text-xs',
                item.status === 'error'
                  ? 'border-kiln-red/40 bg-rose-50/70'
                  : 'border-brand-200 bg-surface',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {item.status === 'error' ? (
                    <AlertCircle size={16} aria-hidden="true" className="shrink-0 text-kiln-red" />
                  ) : (
                    <Loader2
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 animate-spin text-terracotta"
                    />
                  )}
                  <span className="truncate font-medium text-charcoal">{item.fileName}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.status === 'queued' && (
                    <span className="text-muted">Đang chờ lượt tải...</span>
                  )}
                  {item.status === 'uploading' && (
                    <span className="font-mono font-medium text-cobalt">{item.percent}%</span>
                  )}
                  {item.status === 'processing' && (
                    <span className="font-medium text-terracotta">
                      Đang tối ưu trên máy chủ...
                    </span>
                  )}
                  {item.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => handleRetryQueued(item.localId)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-cobalt bg-surface px-3 text-xs font-medium text-cobalt hover:bg-blue-50"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>Thử lại</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Hủy hoặc xóa tệp ${item.fileName}`}
                    onClick={() => handleRemoveQueued(item.localId)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-brand-200 bg-surface px-3 text-xs font-medium text-muted hover:border-kiln-red/40 hover:text-kiln-red"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>

              {(item.status === 'uploading' || item.status === 'processing') && (
                <div
                  role="progressbar"
                  aria-label={`Tiến trình tải ${item.fileName}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={item.percent}
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-100"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-150',
                      item.status === 'processing'
                        ? 'w-full animate-pulse bg-terracotta'
                        : 'bg-cobalt',
                    )}
                    style={item.status === 'uploading' ? { width: `${item.percent}%` } : undefined}
                  />
                </div>
              )}

              {item.status === 'error' && item.errorMessage && (
                <p role="alert" className="mt-1.5 text-kiln-red">
                  {item.errorMessage}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {value.map((image, index) => {
            const isPrimary = Boolean(selectedPrimaryId && selectedPrimaryId === image.id);
            return (
              <div
                key={image.id}
                className={cn(
                  'flex flex-col overflow-hidden rounded-xl border bg-surface shadow-xs',
                  isPrimary ? 'border-terracotta ring-1 ring-terracotta/40' : 'border-brand-200',
                )}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-brand-100">
                  <ProtectedImage
                    src={image.thumbnail_url}
                    alt={`Ảnh đã tải lên #${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {image.isPending && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/95 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>Sẵn sàng</span>
                    </span>
                  )}
                  {isPrimary && (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-terracotta px-2 py-0.5 text-[11px] font-medium text-porcelain">
                      <Star size={11} aria-hidden="true" />
                      <span>{primaryLabel}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-brand-100 p-2">
                  {onSelectPrimary ? (
                    <button
                      type="button"
                      disabled={disabled || isPrimary}
                      onClick={() => onSelectPrimary(image.id)}
                      className={cn(
                        'inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium transition-colors',
                        isPrimary
                          ? 'bg-brand-50 text-terracotta'
                          : 'border border-brand-200 text-charcoal hover:bg-brand-50',
                      )}
                    >
                      <Star size={13} aria-hidden="true" />
                      <span>{isPrimary ? primaryLabel : 'Đặt đại diện'}</span>
                    </button>
                  ) : (
                    <span className="truncate font-mono text-[11px] text-muted">
                      {image.isPending ? '320px & 1600px' : `#${image.id}`}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Xóa ảnh #${image.id}`}
                    onClick={() => handleRemoveUploaded(image.id)}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-brand-200 text-muted transition-colors hover:border-kiln-red/40 hover:bg-rose-50 hover:text-kiln-red disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasPendingImages && (
        <p className="text-xs text-muted">
          Ảnh mới tải lên đang ở trạng thái chờ gắn (tự động dọn sau 24 giờ nếu chưa lưu biểu mẫu
          {earliestPendingExpiry
            ? ` — hết hạn lúc ${formatDateTimeVN(earliestPendingExpiry)}`
            : ''}
          ).
        </p>
      )}
    </div>
  );
}
