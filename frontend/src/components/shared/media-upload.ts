import {
  ApiError,
  apiClient,
  ensureCsrfToken,
  resetCsrfToken,
  type FieldError,
} from '@/lib/api-client';

export type MediaContextType =
  | 'workshop_profile'
  | 'certificate'
  | 'product'
  | 'journal_entry';

export const MEDIA_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const MEDIA_UPLOAD_MAX_CONCURRENCY = 2;
export const MEDIA_ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MEDIA_ACCEPT_ATTRIBUTE = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

export const DEFAULT_MAX_IMAGES_BY_CONTEXT: Readonly<Record<MediaContextType, number>> = {
  product: 10,
  journal_entry: 10,
  workshop_profile: 10,
  certificate: 20,
};

export interface MediaImageItem {
  readonly id: string;
  readonly thumbnail_url: string;
  readonly display_url: string;
  readonly isPending?: boolean;
  readonly unattached_expires_at?: string;
}

export interface UploadedImageDto {
  readonly image_id: string;
  readonly context_type: MediaContextType;
  readonly context_id: string | null;
  readonly thumbnail_url: string;
  readonly display_url: string;
  readonly unattached_expires_at: string;
}

export interface CreatedUploadScopeDto {
  readonly initial_workshop_key: string;
  readonly expires_at: string;
}

export type UploadProgressPhase = 'uploading' | 'processing';

export interface UploadProgressInfo {
  readonly phase: UploadProgressPhase;
  readonly percent: number;
}

export interface UploadMediaImageParams {
  readonly file: File;
  readonly contextType: MediaContextType;
  readonly contextId?: string | null;
  readonly targetWorkshopId?: string;
  readonly initialWorkshopKey?: string;
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: UploadProgressInfo) => void;
}

interface ProblemDetailsBody {
  readonly status?: number;
  readonly code?: string;
  readonly tracking_id?: string;
  readonly errors?: readonly FieldError[];
}

interface SuccessEnvelope<T> {
  readonly success: true;
  readonly data: T;
}

const ALLOWED_EXTENSION_RE = /\.(jpe?g|png|webp)$/i;

export function validateImageFile(file: File): string | null {
  if (file.size <= 0) {
    return 'Tệp ảnh rỗng, vui lòng chọn ảnh khác.';
  }
  if (file.size > MEDIA_UPLOAD_MAX_BYTES) {
    return 'Dung lượng ảnh vượt quá giới hạn 5 MiB.';
  }
  const hasAllowedMime = (MEDIA_ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type);
  const hasAllowedExt = ALLOWED_EXTENSION_RE.test(file.name);
  if (file.type && !hasAllowedMime) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.';
  }
  if (!file.type && !hasAllowedExt) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.';
  }
  return null;
}

export function buildMediaUploadFormData(params: {
  readonly file: File;
  readonly contextType: MediaContextType;
  readonly contextId?: string | null;
  readonly targetWorkshopId?: string;
  readonly initialWorkshopKey?: string;
}): FormData {
  const { file, contextType, contextId, targetWorkshopId, initialWorkshopKey } = params;

  if (initialWorkshopKey && targetWorkshopId) {
    throw new ApiError({ status: 400, code: 'INVALID_INPUT' });
  }
  if (!initialWorkshopKey && !targetWorkshopId) {
    throw new ApiError({ status: 400, code: 'INVALID_INPUT' });
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('context_type', contextType);

  if (initialWorkshopKey) {
    if (contextType !== 'workshop_profile') {
      throw new ApiError({ status: 403, code: 'PERMISSION_DENIED' });
    }
    // Admin khởi tạo hộ: backend yêu cầu chỉ gửi initial_workshop_key (không gửi target_workshop_id/context_id).
    formData.append('initial_workshop_key', initialWorkshopKey);
  } else if (targetWorkshopId) {
    formData.append('target_workshop_id', targetWorkshopId);
    if (contextId) {
      formData.append('context_id', contextId);
    }
  }

  return formData;
}

function parseRetryAfterHeader(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function parseXhrError(xhr: XMLHttpRequest): ApiError {
  let body: ProblemDetailsBody | null = null;
  try {
    if (xhr.responseText) {
      body = JSON.parse(xhr.responseText) as ProblemDetailsBody;
    }
  } catch {
    body = null;
  }

  const status = body?.status ?? (xhr.status || 500);
  const code = body?.code ?? (status >= 500 ? 'INTERNAL_SERVER_ERROR' : '');

  if (code === 'CSRF_INVALID') {
    resetCsrfToken();
  }

  return new ApiError({
    status,
    code,
    errors: Array.isArray(body?.errors) ? body.errors : [],
    trackingId: typeof body?.tracking_id === 'string' ? body.tracking_id : undefined,
    retryAfter: parseRetryAfterHeader(xhr.getResponseHeader('Retry-After')),
  });
}

export function formatUploadErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMIT_EXCEEDED' && error.retryAfter !== undefined) {
      return `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${error.retryAfter} giây.`;
    }
    if (error.status >= 500 && error.trackingId) {
      return `${error.message} (Mã tra cứu: ${error.trackingId})`;
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Không thể tải ảnh lên máy chủ. Vui lòng thử lại.';
}

export function toMediaImageItem(dto: UploadedImageDto): MediaImageItem {
  return {
    id: dto.image_id,
    thumbnail_url: dto.thumbnail_url,
    display_url: dto.display_url,
    isPending: true,
    unattached_expires_at: dto.unattached_expires_at,
  };
}

export async function uploadMediaImage(
  params: UploadMediaImageParams,
): Promise<UploadedImageDto> {
  const { file, contextType, contextId, targetWorkshopId, initialWorkshopKey, signal, onProgress } =
    params;

  if (signal?.aborted) {
    throw new DOMException('Upload aborted', 'AbortError');
  }

  const csrfToken = await ensureCsrfToken();

  if (signal?.aborted) {
    throw new DOMException('Upload aborted', 'AbortError');
  }

  const formData = buildMediaUploadFormData({
    file,
    contextType,
    contextId,
    targetWorkshopId,
    initialWorkshopKey,
  });

  return new Promise<UploadedImageDto>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
    };

    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const succeed = (dto: UploadedImageDto) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(dto);
    };

    const handleAbort = () => {
      xhr.abort();
      fail(new DOMException('Upload aborted', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.open('POST', '/api/v1/media/upload');
    xhr.withCredentials = false;
    xhr.setRequestHeader('X-CSRF-Token', csrfToken);

    if (xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (!onProgress) return;
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)));
          onProgress({
            phase: percent >= 100 ? 'processing' : 'uploading',
            percent,
          });
        }
      };

      xhr.upload.onload = () => {
        onProgress?.({ phase: 'processing', percent: 100 });
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const payload = JSON.parse(xhr.responseText) as SuccessEnvelope<UploadedImageDto>;
          if (!payload?.data?.image_id) {
            fail(new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR' }));
            return;
          }
          succeed(payload.data);
        } catch {
          fail(new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR' }));
        }
        return;
      }

      fail(parseXhrError(xhr));
    };

    xhr.onerror = () => {
      fail(new Error('Mất kết nối mạng khi tải ảnh lên. Vui lòng kiểm tra mạng và thử lại.'));
    };

    xhr.ontimeout = () => {
      fail(new Error('Hết thời gian chờ khi tải ảnh lên. Vui lòng thử lại.'));
    };

    xhr.onabort = () => {
      fail(new DOMException('Upload aborted', 'AbortError'));
    };

    onProgress?.({ phase: 'uploading', percent: 0 });
    xhr.send(formData);
  });
}

export async function createAdminWorkshopUploadScope(): Promise<CreatedUploadScopeDto> {
  const response = await apiClient.post<SuccessEnvelope<CreatedUploadScopeDto>>(
    '/admin/workshop-upload-scopes',
    {},
  );
  return response.data;
}
