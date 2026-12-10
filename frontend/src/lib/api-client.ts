import { getErrorMessage } from './error-messages';

const API_PREFIX = '/api/v1';
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

interface ProblemDetailsBody {
  readonly status?: number;
  readonly code?: string;
  readonly tracking_id?: string;
  readonly errors?: readonly FieldError[];
}

interface CsrfResponseBody {
  readonly data?: {
    readonly csrf_token?: string;
  };
}

export type AuthEventType = 'session-expired' | 'temp-password-restricted';
export type AuthEventListener = (event: AuthEventType) => void;

export interface ApiRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly headers?: HeadersInit;
  readonly idempotencyKey?: string;
  readonly signal?: AbortSignal;
  readonly skipAuthEvents?: boolean;
  readonly responseType?: 'json' | 'blob';
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: readonly FieldError[];
  readonly trackingId?: string;
  readonly retryAfter?: number;

  constructor(params: {
    status: number;
    code: string;
    errors?: readonly FieldError[];
    trackingId?: string;
    retryAfter?: number;
  }) {
    super(getErrorMessage(params.code));
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.errors = params.errors ?? [];
    this.trackingId = params.trackingId;
    this.retryAfter = params.retryAfter;
  }
}

let csrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;
const authListeners = new Set<AuthEventListener>();

function buildUrl(path: string): string {
  if (path.startsWith('/api/')) return path;
  return `${API_PREFIX}${path.startsWith('/') ? path : `/${path}`}`;
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function emitAuthEvent(event: AuthEventType): void {
  for (const listener of authListeners) {
    listener(event);
  }
}

async function parseError(response: Response): Promise<ApiError> {
  let body: ProblemDetailsBody | null = null;
  try {
    body = (await response.json()) as ProblemDetailsBody;
  } catch {
    body = null;
  }

  return new ApiError({
    status: body?.status ?? response.status,
    code: body?.code ?? (response.status >= 500 ? 'INTERNAL_SERVER_ERROR' : ''),
    errors: Array.isArray(body?.errors) ? body.errors : [],
    trackingId: typeof body?.tracking_id === 'string' ? body.tracking_id : undefined,
    retryAfter: parseRetryAfter(response.headers.get('Retry-After')),
  });
}

export function subscribeAuthEvents(listener: AuthEventListener): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export function resetCsrfToken(): void {
  csrfToken = null;
  csrfPromise = null;
}

export async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (csrfPromise) return csrfPromise;

  csrfPromise = (async () => {
    const response = await fetch(buildUrl('/auth/csrf'), {
      method: 'GET',
      credentials: 'same-origin',
    });

    if (!response.ok) {
      throw await parseError(response);
    }

    const payload = (await response.json()) as CsrfResponseBody;
    const token = payload.data?.csrf_token;
    if (!token) {
      throw new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR' });
    }
    csrfToken = token;
    return token;
  })();

  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers: extraHeaders,
    idempotencyKey,
    signal,
    skipAuthEvents = false,
    responseType = 'json',
  } = options;

  const headers = new Headers(extraHeaders);

  if (MUTATION_METHODS.has(method)) {
    const token = await ensureCsrfToken();
    headers.set('X-CSRF-Token', token);
  }

  if (idempotencyKey) {
    headers.set('X-Idempotency-Key', idempotencyKey);
  }

  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(buildUrl(path), {
    method,
    credentials: 'same-origin',
    headers,
    body: requestBody,
    signal,
  });

  if (!response.ok) {
    const error = await parseError(response);
    if (!skipAuthEvents) {
      if (error.status === 401 && error.code === 'SESSION_EXPIRED') {
        emitAuthEvent('session-expired');
      } else if (error.status === 403 && error.code === 'TEMP_PASSWORD_RESTRICTED') {
        emitAuthEvent('temp-password-restricted');
      }
    }
    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (responseType === 'blob') {
    return (await response.blob()) as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  request: apiRequest,
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T = void>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => apiRequest<T>(path, { ...options, method: 'DELETE', body }),
  getBlob: (path: string, options?: Omit<ApiRequestOptions, 'method' | 'body' | 'responseType'>) =>
    apiRequest<Blob>(path, { ...options, method: 'GET', responseType: 'blob' }),
};
