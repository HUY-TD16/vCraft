import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileUpload } from '../../src/components/shared/FileUpload';
import {
  MEDIA_UPLOAD_MAX_BYTES,
  buildMediaUploadFormData,
  createAdminWorkshopUploadScope,
  formatUploadErrorMessage,
  toMediaImageItem,
  uploadMediaImage,
  validateImageFile,
  type UploadProgressInfo,
} from '../../src/components/shared/media-upload';
import { ApiError, resetCsrfToken } from '../../src/lib/api-client';
import { API_ERROR_MESSAGES } from '../../src/lib/error-messages';
import { mockRequest } from '../../src/mocks/mock-api';

class MockXmlHttpRequest {
  static instances: MockXmlHttpRequest[] = [];
  static nextBehavior: (xhr: MockXmlHttpRequest, body: FormData) => void = () => {};

  method = '';
  url = '';
  withCredentials = false;
  requestHeaders: Record<string, string> = {};
  responseHeaders: Record<string, string> = {};
  status = 0;
  responseText = '';
  aborted = false;

  upload = {
    onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null,
    onload: null as (() => void) | null,
  };

  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    MockXmlHttpRequest.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.requestHeaders[name] = value;
  }

  getResponseHeader(name: string): string | null {
    const key = Object.keys(this.responseHeaders).find(
      (header) => header.toLowerCase() === name.toLowerCase(),
    );
    return key ? this.responseHeaders[key] : null;
  }

  send(body: FormData) {
    MockXmlHttpRequest.nextBehavior(this, body);
  }

  abort() {
    this.aborted = true;
    this.onabort?.();
  }
}

function makeFile(name: string, type: string, sizeBytes = 1024): File {
  return new File([new Uint8Array(sizeBytes)], name, { type });
}

describe('media-upload helpers', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    resetCsrfToken();
    fetchMock.mockReset();
    MockXmlHttpRequest.instances = [];
    MockXmlHttpRequest.nextBehavior = () => {};
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('XMLHttpRequest', MockXmlHttpRequest);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates image format, empty file and 5 MiB limit', () => {
    expect(validateImageFile(makeFile('am-chen.jpg', 'image/jpeg', 128))).toBeNull();
    expect(validateImageFile(makeFile('lo-gom.png', 'image/png', 128))).toBeNull();
    expect(validateImageFile(makeFile('binh.webp', 'image/webp', 128))).toBeNull();

    expect(validateImageFile(makeFile('empty.jpg', 'image/jpeg', 0))).toContain('rỗng');
    expect(
      validateImageFile(makeFile('huge.jpg', 'image/jpeg', MEDIA_UPLOAD_MAX_BYTES + 1)),
    ).toContain('5 MiB');
    expect(validateImageFile(makeFile('anim.gif', 'image/gif', 128))).toContain('JPG, PNG hoặc WebP');
    expect(validateImageFile(makeFile('doc.pdf', 'application/pdf', 128))).toContain(
      'JPG, PNG hoặc WebP',
    );
  });

  it('builds strict FormData separately for Artisan and Admin initial scope', () => {
    const file = makeFile('coc.webp', 'image/webp');

    const artisanForm = buildMediaUploadFormData({
      file,
      contextType: 'product',
      contextId: '701',
      targetWorkshopId: '301',
    });
    expect(artisanForm.get('context_type')).toBe('product');
    expect(artisanForm.get('target_workshop_id')).toBe('301');
    expect(artisanForm.get('context_id')).toBe('701');
    expect(artisanForm.has('initial_workshop_key')).toBe(false);

    const adminForm = buildMediaUploadFormData({
      file,
      contextType: 'workshop_profile',
      contextId: '301',
      initialWorkshopKey: 'scope-key-uuid',
    });
    expect(adminForm.get('context_type')).toBe('workshop_profile');
    expect(adminForm.get('initial_workshop_key')).toBe('scope-key-uuid');
    expect(adminForm.has('target_workshop_id')).toBe(false);
    expect(adminForm.has('context_id')).toBe(false);

    expect(() =>
      buildMediaUploadFormData({
        file,
        contextType: 'product',
        initialWorkshopKey: 'scope-key-uuid',
      }),
    ).toThrowError(ApiError);

    expect(() =>
      buildMediaUploadFormData({
        file,
        contextType: 'product',
      }),
    ).toThrowError(ApiError);
  });

  it('uploads image via XHR with CSRF token, reports progress phases, and maps UploadedImageDto', async () => {
    const uploadFixture = await mockRequest('upload-image');
    const uploadFixtureText = await uploadFixture.text();
    fetchMock.mockResolvedValueOnce(await mockRequest('csrf'));

    MockXmlHttpRequest.nextBehavior = (xhr) => {
      xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
      xhr.upload.onload?.();
      xhr.status = 201;
      xhr.responseText = uploadFixtureText;
      xhr.onload?.();
    };

    const progressLog: UploadProgressInfo[] = [];
    const result = await uploadMediaImage({
      file: makeFile('moc.jpg', 'image/jpeg'),
      contextType: 'journal_entry',
      targetWorkshopId: '301',
      onProgress: (info) => progressLog.push(info),
    });

    expect(MockXmlHttpRequest.instances).toHaveLength(1);
    const xhr = MockXmlHttpRequest.instances[0];
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('/api/v1/media/upload');
    expect(xhr.requestHeaders['X-CSRF-Token']).toBe('mock-csrf-token');
    expect(progressLog).toEqual([
      { phase: 'uploading', percent: 0 },
      { phase: 'uploading', percent: 50 },
      { phase: 'processing', percent: 100 },
    ]);

    expect(result.image_id).toBe('801');
    expect(result.thumbnail_url).toBe('/api/v1/media/pending/801/thumbnail');

    const item = toMediaImageItem(result);
    expect(item).toMatchObject({
      id: '801',
      thumbnail_url: '/api/v1/media/pending/801/thumbnail',
      display_url: '/api/v1/media/pending/801/display',
      isPending: true,
    });
  });

  it('parses Problem Details on XHR failure including 409 quota, 429 Retry-After, and 503 tracking_id', async () => {
    const quotaFixture = await mockRequest('quota-exceeded');
    const quotaText = await quotaFixture.text();
    const unavailableFixture = await mockRequest('image-processing-unavailable');
    const unavailableText = await unavailableFixture.text();
    const rateLimitFixture = await mockRequest('rate-limit');
    const rateLimitText = await rateLimitFixture.text();

    fetchMock.mockResolvedValueOnce(await mockRequest('csrf'));

    MockXmlHttpRequest.nextBehavior = (xhr) => {
      xhr.status = 409;
      xhr.responseText = quotaText;
      xhr.onload?.();
    };
    await expect(
      uploadMediaImage({
        file: makeFile('a.jpg', 'image/jpeg'),
        contextType: 'product',
        targetWorkshopId: '301',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'STORAGE_QUOTA_EXCEEDED',
      message: API_ERROR_MESSAGES.STORAGE_QUOTA_EXCEEDED,
    });

    MockXmlHttpRequest.nextBehavior = (xhr) => {
      xhr.status = 429;
      xhr.responseHeaders = { 'Retry-After': '30' };
      xhr.responseText = rateLimitText;
      xhr.onload?.();
    };
    let rateError: unknown;
    try {
      await uploadMediaImage({
        file: makeFile('b.jpg', 'image/jpeg'),
        contextType: 'product',
        targetWorkshopId: '301',
      });
    } catch (err) {
      rateError = err;
    }
    expect(formatUploadErrorMessage(rateError)).toBe(
      'Bạn thao tác quá nhanh. Vui lòng thử lại sau 30 giây.',
    );

    MockXmlHttpRequest.nextBehavior = (xhr) => {
      xhr.status = 503;
      xhr.responseText = unavailableText;
      xhr.onload?.();
    };
    let serviceError: unknown;
    try {
      await uploadMediaImage({
        file: makeFile('c.jpg', 'image/jpeg'),
        contextType: 'product',
        targetWorkshopId: '301',
      });
    } catch (err) {
      serviceError = err;
    }
    expect(formatUploadErrorMessage(serviceError)).toContain('Mã tra cứu:');
  });

  it('creates an Admin initial workshop upload scope via apiClient', async () => {
    fetchMock
      .mockResolvedValueOnce(await mockRequest('csrf'))
      .mockResolvedValueOnce(await mockRequest('create-upload-scope'));

    const scope = await createAdminWorkshopUploadScope();
    expect(scope.initial_workshop_key).toBeTruthy();
    expect(scope.expires_at).toBeTruthy();
  });
});

describe('FileUpload component', () => {
  it('renders dropzone, counter, 44px controls, existing images, primary badge, and pending TTL note', () => {
    const queryClient = new QueryClient();
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(FileUpload, {
          contextType: 'workshop_profile',
          targetWorkshopId: '301',
          label: 'Ảnh xưởng gốm',
          required: true,
          maxFiles: 10,
          selectedPrimaryId: '801',
          onSelectPrimary: () => {},
          value: [
            {
              id: '801',
              thumbnail_url: '/api/v1/media/pending/801/thumbnail',
              display_url: '/api/v1/media/pending/801/display',
              isPending: true,
              unattached_expires_at: '2026-11-11T09:00:00.000Z',
            },
          ],
          onChange: () => {},
        }),
      ),
    );

    expect(html).toContain('Ảnh xưởng gốm');
    expect(html).toContain('1/10 ảnh');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('Sẵn sàng');
    expect(html).toContain('Ảnh đại diện');
    expect(html).toContain('tự động dọn sau 24 giờ');
    expect(html).toContain('16:00 11/11/2026');
  });

  it('shows limit reached and missing target warning when appropriate', () => {
    const queryClient = new QueryClient();
    const fullHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(FileUpload, {
          contextType: 'product',
          targetWorkshopId: '301',
          maxFiles: 1,
          value: [
            {
              id: '802',
              thumbnail_url: '/api/v1/media/current/product/701/images/802/thumbnail',
              display_url: '/api/v1/media/current/product/701/images/802/display',
            },
          ],
          onChange: () => {},
        }),
      ),
    );
    expect(fullHtml).toContain('Đã đạt giới hạn tối đa 1 ảnh');

    const missingTargetHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(FileUpload, {
          contextType: 'workshop_profile',
          value: [],
          onChange: () => {},
        }),
      ),
    );
    expect(missingTargetHtml).toContain('Chưa xác định phạm vi tải ảnh');
  });
});

describe('qrcode dependency sanity', () => {
  it('generates valid SVG markup for public traceability URL', async () => {
    const svg = await QRCode.toString('https://vcraft.local/traceability/demo-bat-trang-901', {
      type: 'svg',
      margin: 2,
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });
});
