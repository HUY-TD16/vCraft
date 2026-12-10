import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiClient,
  ensureCsrfToken,
  resetCsrfToken,
  subscribeAuthEvents,
  type AuthEventType,
} from '../../src/lib/api-client';
import { API_ERROR_MESSAGES } from '../../src/lib/error-messages';
import { mockRequest } from '../../src/mocks/mock-api';

describe('api-client', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    resetCsrfToken();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches CSRF token once, caches it in memory, and sends X-CSRF-Token on mutations', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('csrf'))
      .mockResolvedValueOnce(await mockRequest('create-request'))
      .mockResolvedValueOnce(await mockRequest('create-request'));

    await apiClient.post('/buyer/quote-requests', {});
    await apiClient.post('/buyer/quote-requests', {});

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/auth/csrf');
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('same-origin');

    const postInit = fetchMock.mock.calls[1][1];
    const headers = new Headers(postInit?.headers);
    expect(headers.get('X-CSRF-Token')).toBe('mock-csrf-token');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(postInit?.credentials).toBe('same-origin');
  });

  it('re-fetches CSRF token after resetCsrfToken()', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('csrf'))
      .mockResolvedValueOnce(await mockRequest('csrf'));

    await ensureCsrfToken();
    resetCsrfToken();
    const token = await ensureCsrfToken();

    expect(token).toBe('mock-csrf-token');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends X-Idempotency-Key and omits Content-Type for FormData uploads', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('csrf'))
      .mockResolvedValueOnce(await mockRequest('upload-image'));

    const formData = new FormData();
    formData.append('context_type', 'product');

    await apiClient.post('/media/upload', formData, {
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
    });

    const uploadInit = fetchMock.mock.calls[1][1];
    const headers = new Headers(uploadInit?.headers);
    expect(headers.get('X-Idempotency-Key')).toBe('11111111-1111-4111-8111-111111111111');
    expect(headers.has('Content-Type')).toBe(false);
    expect(uploadInit?.body).toBe(formData);
  });

  it('returns undefined on 204 No Content and Blob on getBlob', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('csrf'))
      .mockResolvedValueOnce(await mockRequest('delete-product'))
      .mockResolvedValueOnce(await mockRequest('image-current'));

    const deleted = await apiClient.delete('/artisan/products/701');
    expect(deleted).toBeUndefined();

    const blob = await apiClient.getBlob('/media/current/product/701/images/801/display');
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(0);
  });

  it('parses Problem Details for 400, 409, 429 Retry-After and 500 tracking_id', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('invalid-input'))
      .mockResolvedValueOnce(await mockRequest('version-conflict'))
      .mockResolvedValueOnce(await mockRequest('rate-limit'))
      .mockResolvedValueOnce(await mockRequest('internal-error'));

    await expect(apiClient.get('/buyer/quote-requests/10001')).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'INVALID_INPUT',
      message: API_ERROR_MESSAGES.INVALID_INPUT,
      errors: [{ field: '/quantity', message: 'Số lượng phải là số nguyên dương.' }],
    });

    await expect(apiClient.get('/buyer/quote-requests/10001')).rejects.toMatchObject({
      status: 409,
      code: 'CONCURRENCY_CONFLICT',
    });

    await expect(apiClient.get('/auth/login')).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: 30,
    });

    await expect(apiClient.get('/quote-requests/10001')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      trackingId: 'fd170555-8e69-4eab-a7f8-9c5604d7ca0c',
    });
  });

  it('emits global auth events for SESSION_EXPIRED and TEMP_PASSWORD_RESTRICTED unless skipped', async () => {
    const events: AuthEventType[] = [];
    const unsubscribe = subscribeAuthEvents((event) => events.push(event));

    fetchMock
      .mockResolvedValueOnce(await mockRequest('session-expired'))
      .mockResolvedValueOnce(await mockRequest('temp-password-restricted'))
      .mockResolvedValueOnce(await mockRequest('session-expired'));

    await expect(apiClient.get('/quote-requests/10001')).rejects.toBeInstanceOf(ApiError);
    await expect(apiClient.get('/artisan/workshop')).rejects.toBeInstanceOf(ApiError);
    await expect(
      apiClient.get('/auth/me', { skipAuthEvents: true }),
    ).rejects.toBeInstanceOf(ApiError);

    unsubscribe();

    expect(events).toEqual(['session-expired', 'temp-password-restricted']);
  });
});
