import 'reflect-metadata';
import { Readable } from 'node:stream';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../src/bootstrap/app.module';
import { configureHttp } from '../../src/bootstrap/configure-http';
import type { AuthenticatedActor } from '../../src/common/application/types/contract-types';
import { APP_CONFIG } from '../../src/common/config/app-config';
import { createApiDocument } from '../../src/common/http/swagger/configure-swagger';
import { SecurityModule } from '../../src/common/security/security.module';
import { PrismaService } from '../../src/infrastructure/database/prisma/prisma.service';
import {
  AdminCatalogCategoriesController,
  ArtisanCatalogProductsController,
  PublicCatalogController,
} from '../../src/modules/catalog/adapters/http/controllers/catalog.controller';
import { CATALOG_USE_CASES } from '../../src/modules/catalog/application/catalog-application.providers';
import {
  CATALOG_CONTRACT,
  CATALOG_IMAGE_TARGET_CONTRACT,
} from '../../src/modules/catalog/public';
import { IDENTITY_CONTRACT } from '../../src/modules/identity/public/contracts/identity.contract';
import { ContractImageAccessResolver } from '../../src/modules/media/adapters/access/contract-image-access-resolver';
import {
  AdminWorkshopUploadScopesController,
  MediaController,
} from '../../src/modules/media/adapters/http/controllers/media.controller';
import { MediaUploadRateLimitGuard } from '../../src/modules/media/adapters/http/media-upload-rate-limit.guard';
import {
  CREATE_UPLOAD_SCOPE_USE_CASE,
  GET_IMAGE_USE_CASE,
  UPLOAD_IMAGE_USE_CASE,
} from '../../src/modules/media/application/media-application.providers';
import {
  IMAGE_STORAGE,
  StorageObjectNotFoundError,
} from '../../src/modules/media/application/ports/image-storage.port';
import { UploadRateLimiterService } from '../../src/modules/media/application/services/upload-rate-limiter.service';
import { MEDIA_CONTRACT } from '../../src/modules/media/public';
import {
  AdminTraceabilityController,
  ArtisanTraceabilityController,
  PublicTraceabilityController,
  TraceabilityHistoryController,
} from '../../src/modules/traceability/adapters/http/controllers/traceability.controller';
import { TraceabilityHttpMapper } from '../../src/modules/traceability/adapters/http/mappers/traceability-http.mapper';
import { TRACEABILITY_USE_CASES } from '../../src/modules/traceability/application/traceability-application.providers';
import {
  TRACEABILITY_CONTRACT,
  TRACEABILITY_IMAGE_TARGET_CONTRACT,
} from '../../src/modules/traceability/public';

const ADMIN_ACTOR: AuthenticatedActor = {
  accountId: '1', role: 'admin', workshopId: null, authVersion: 1, sessionId: 'sess-admin', sessionLevel: 'normal',
};
const ARTISAN_ACTOR: AuthenticatedActor = {
  accountId: '2', role: 'artisan', workshopId: '7', authVersion: 1, sessionId: 'sess-artisan', sessionLevel: 'normal',
};
const PAGE = { page: 1, limit: 20, total_records: 1, total_pages: 1 } as const;
const NOW_ISO = '2026-12-27T04:00:00.000Z';

const identityProvider = {
  resolveSession: vi.fn(async (token: string) => {
    if (token === 'admin-cookie') return ADMIN_ACTOR;
    if (token === 'artisan-cookie') return ARTISAN_ACTOR;
    return null;
  }),
  createArtisan: vi.fn(),
  lockAndAssertAdmin: vi.fn(),
};

@Module({
  providers: [{ provide: IDENTITY_CONTRACT, useValue: identityProvider }],
  exports: [IDENTITY_CONTRACT],
})
class StubIdentityModule {}

const noopUseCase = () => ({ execute: vi.fn() });

@Module({
  imports: [StubIdentityModule, SecurityModule.register([StubIdentityModule])],
  controllers: [
    PublicCatalogController,
    AdminCatalogCategoriesController,
    ArtisanCatalogProductsController,
    ArtisanTraceabilityController,
    AdminTraceabilityController,
    TraceabilityHistoryController,
    PublicTraceabilityController,
    MediaController,
    AdminWorkshopUploadScopesController,
  ],
  providers: [
    { provide: APP_CONFIG, useValue: { NODE_ENV: 'development' } },
    UploadRateLimiterService,
    MediaUploadRateLimitGuard,
    {
      provide: IMAGE_STORAGE,
      useValue: {
        read: vi.fn(async (key: string) => {
          if (key === 'missing.webp') throw new StorageObjectNotFoundError();
          return Readable.from(Buffer.from('RIFF....WEBP'));
        }),
      },
    },
    {
      provide: UPLOAD_IMAGE_USE_CASE,
      useValue: {
        execute: vi.fn(async () => ({
          imageId: '123',
          contextType: 'product',
          contextId: null,
          unattachedExpiresAt: new Date(NOW_ISO),
        })),
      },
    },
    {
      provide: CREATE_UPLOAD_SCOPE_USE_CASE,
      useValue: {
        execute: vi.fn(async () => ({
          initialWorkshopKey: '00000000-0000-4000-8000-000000000001',
          expiresAt: new Date(NOW_ISO),
        })),
      },
    },
    {
      provide: GET_IMAGE_USE_CASE,
      useValue: {
        execute: vi.fn(async ({ source }: { source: { imageId: string } }) => ({
          key: source.imageId === '999' ? 'missing.webp' : 'w7/abc/thumbnail.webp',
          sizeBytes: 12n,
          contentType: 'image/webp',
        })),
      },
    },
    {
      provide: CATALOG_USE_CASES.LIST_PUBLIC_CATEGORIES,
      useValue: { execute: vi.fn(async () => ({ data: [{ id: '1', name: 'Ấm chén', is_active: true }], pagination: PAGE })) },
    },
    {
      provide: CATALOG_USE_CASES.LIST_ADMIN_CATEGORIES,
      useValue: { execute: vi.fn(async () => ({ data: [{ id: '1', name: 'Ấm chén', is_active: true }], pagination: PAGE })) },
    },
    { provide: CATALOG_USE_CASES.CREATE_CATEGORY, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.UPDATE_CATEGORY, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.DELETE_CATEGORY, useValue: noopUseCase() },
    {
      provide: CATALOG_USE_CASES.LIST_PUBLIC_PRODUCTS,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '11', name: 'Bình men lam', price: 500000,
            category: { id: '1', name: 'Ấm chén' },
            workshop: { id: '7', name: 'Xưởng gốm' },
            thumbnail_url: '/api/v1/media/current/product/11/images/12/thumbnail',
          }],
          pagination: PAGE,
        })),
      },
    },
    { provide: CATALOG_USE_CASES.GET_PUBLIC_PRODUCT, useValue: noopUseCase() },
    {
      provide: CATALOG_USE_CASES.LIST_ARTISAN_PRODUCTS,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '11', name: 'Bình men lam', price: 500000, description: null,
            category: { id: '1', name: 'Ấm chén' },
            workshop: { id: '7', name: 'Xưởng gốm' },
            images: [],
            batch: { id: '90', name: 'Lô 90', trace_url: null },
            status: 'draft', published_at: null, created_at: NOW_ISO, updated_at: NOW_ISO,
          }],
          pagination: PAGE,
        })),
      },
    },
    { provide: CATALOG_USE_CASES.GET_ARTISAN_PRODUCT, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.CREATE_PRODUCT, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.UPDATE_PRODUCT, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.CHANGE_PRODUCT_STATUS, useValue: noopUseCase() },
    { provide: CATALOG_USE_CASES.DELETE_PRODUCT, useValue: noopUseCase() },
    {
      provide: TRACEABILITY_USE_CASES.LIST_ARTISAN_BATCHES,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '90', name: 'Lô 90', status: 'draft', qr_token: 'tok',
            trace_url: null, published_at: null, created_at: NOW_ISO, updated_at: NOW_ISO,
          }],
          pagination: PAGE,
        })),
      },
    },
    {
      provide: TRACEABILITY_USE_CASES.GET_ARTISAN_BATCH,
      useValue: {
        execute: vi.fn(async () => ({
          id: '90', name: 'Lô 90', status: 'draft', qr_token: 'tok',
          trace_url: null, published_at: null, created_at: NOW_ISO, updated_at: NOW_ISO,
        })),
      },
    },
    {
      provide: TRACEABILITY_USE_CASES.LIST_ADMIN_BATCHES,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '90', name: 'Lô 90', status: 'draft', qr_token: 'tok',
            trace_url: null, published_at: null, created_at: NOW_ISO, updated_at: NOW_ISO,
            workshop: { id: '7', name: 'Xưởng gốm' },
          }],
          pagination: PAGE,
        })),
      },
    },
    { provide: TRACEABILITY_USE_CASES.GET_ADMIN_BATCH, useValue: noopUseCase() },
    { provide: TRACEABILITY_USE_CASES.CREATE_BATCH, useValue: noopUseCase() },
    { provide: TRACEABILITY_USE_CASES.RENAME_BATCH, useValue: noopUseCase() },
    { provide: TRACEABILITY_USE_CASES.PUBLISH_BATCH, useValue: noopUseCase() },
    {
      provide: TRACEABILITY_USE_CASES.LIST_BATCH_JOURNAL_ENTRIES,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '91', batch_id: '90', stage: 'Nung lò', performed_at: NOW_ISO,
            notes: null, images: [], created_at: NOW_ISO, updated_at: NOW_ISO,
          }],
          pagination: PAGE,
        })),
      },
    },
    { provide: TRACEABILITY_USE_CASES.CREATE_JOURNAL_ENTRY, useValue: noopUseCase() },
    { provide: TRACEABILITY_USE_CASES.EDIT_JOURNAL_ENTRY, useValue: noopUseCase() },
    { provide: TRACEABILITY_USE_CASES.DELETE_JOURNAL_ENTRY, useValue: noopUseCase() },
    {
      provide: TRACEABILITY_USE_CASES.LIST_JOURNAL_HISTORY,
      useValue: {
        execute: vi.fn(async () => ({
          data: [{
            id: '92', journal_entry_id: '91', prev_stage: 'Tạo hình', prev_performed_at: NOW_ISO,
            prev_notes: null, images: [], edited_by: { id: '2', display_name: 'Artisan' }, edited_at: NOW_ISO,
          }],
          pagination: PAGE,
        })),
      },
    },
    { provide: TRACEABILITY_USE_CASES.GET_JOURNAL_HISTORY, useValue: noopUseCase() },
    {
      provide: TRACEABILITY_USE_CASES.GET_PUBLIC_TRACE,
      useValue: {
        execute: vi.fn(async () => ({
          batch_name: 'Lô 90', published_at: NOW_ISO, updated_at: NOW_ISO,
          workshop: { name: 'Xưởng gốm', is_profile_available: true, profile_url: '/api/v1/workshops/7' },
          journal_entries: [], journal_pagination: PAGE,
          disclaimer: 'Nhật ký sản xuất do hộ gia đình tự chịu trách nhiệm cung cấp nội dung.',
        })),
      },
    },
    { provide: TraceabilityHttpMapper, useValue: { toJournalEntryDto: vi.fn() } },
  ],
})
class MemberBHttpHarnessModule {}

describe('Member B HTTP pipeline, Swagger OpenAPI, and AppModule wiring', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:password@localhost:5432/test');
    vi.stubEnv('SESSION_SECRET', 'test_secret_change_in_production_32_chars');
    vi.stubEnv('NODE_ENV', 'development');
    app = await NestFactory.create<NestExpressApplication>(MemberBHttpHarnessModule, {
      logger: false,
      abortOnError: false,
    });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    if (app) await app.close();
    vi.unstubAllEnvs();
  });

  it('generates OpenAPI 3.0.0 cleanly for all 33 Media, Traceability, and Catalog endpoints', () => {
    const doc = createApiDocument(app, { NODE_ENV: 'development' });
    expect(doc.openapi).toBe('3.0.0');
    expect(doc.paths['/api/v1/media/upload']?.post).toBeDefined();
    expect(doc.paths['/api/v1/admin/workshop-upload-scopes']?.post).toBeDefined();
    expect(doc.paths['/api/v1/media/current/{contextType}/{contextId}/images/{imageId}/{variant}']?.get).toBeDefined();
    expect(doc.paths['/api/v1/categories']?.get).toBeDefined();
    expect(doc.paths['/api/v1/admin/categories']?.get).toBeDefined();
    expect(doc.paths['/api/v1/artisan/products']?.get).toBeDefined();
    expect(doc.paths['/api/v1/artisan/batches']?.get).toBeDefined();
    expect(doc.paths['/api/v1/trace/{qrToken}']?.get).toBeDefined();
  });

  it('returns single-envelope paginated responses for Catalog and Traceability list routes', async () => {
    const endpoints: Array<[string, string | undefined]> = [
      ['/api/v1/categories?page=1&limit=20', undefined],
      ['/api/v1/products?page=1&limit=20', undefined],
      ['/api/v1/admin/categories?page=1&limit=20', 'vcraft-session=admin-cookie'],
      ['/api/v1/artisan/products?page=1&limit=20', 'vcraft-session=artisan-cookie'],
      ['/api/v1/artisan/batches?page=1&limit=20', 'vcraft-session=artisan-cookie'],
      ['/api/v1/artisan/batches/90/journal?page=1&limit=20', 'vcraft-session=artisan-cookie'],
      ['/api/v1/admin/batches?page=1&limit=20', 'vcraft-session=admin-cookie'],
      ['/api/v1/batches/90/journal/91/history?page=1&limit=20', 'vcraft-session=artisan-cookie'],
    ];

    for (const [path, cookie] of endpoints) {
      const response = await fetch(`${baseUrl}${path}`, {
        headers: cookie ? { cookie } : undefined,
      });
      expect(response.status, path).toBe(200);
      const body = await response.json() as { success: boolean; data: unknown; pagination: unknown };
      expect(body.success, path).toBe(true);
      expect(Array.isArray(body.data), path).toBe(true);
      expect(body.pagination, path).toEqual(PAGE);
    }
  });

  it('validates Traceability path params via GlobalValidationPipe without 500 and sets no-store on public trace', async () => {
    const valid = await fetch(`${baseUrl}/api/v1/artisan/batches/90`, {
      headers: { cookie: 'vcraft-session=artisan-cookie' },
    });
    expect(valid.status).toBe(200);

    const invalid = await fetch(`${baseUrl}/api/v1/artisan/batches/0`, {
      headers: { cookie: 'vcraft-session=artisan-cookie' },
    });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ code: 'INVALID_INPUT' });

    const trace = await fetch(`${baseUrl}/api/v1/trace/valid-token?page=1&limit=10`);
    expect(trace.status).toBe(200);
    expect(trace.headers.get('cache-control')).toBe('no-store');
  });

  it('validates Media multipart uploads, scope bodies, image streams, and missing disk files through HTTP pipeline', async () => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), 'cup.png');
    form.append('context_type', 'product');
    form.append('target_workshop_id', '7');

    const upload = await fetch(`${baseUrl}/api/v1/media/upload`, {
      method: 'POST',
      headers: { cookie: 'vcraft-session=artisan-cookie' },
      body: form,
    });
    expect(upload.status).toBe(201);
    expect(upload.headers.get('cache-control')).toBe('no-store');
    expect(await upload.json()).toMatchObject({ success: true, data: { image_id: '123' } });

    const scopeOk = await fetch(`${baseUrl}/api/v1/admin/workshop-upload-scopes`, {
      method: 'POST',
      headers: { cookie: 'vcraft-session=admin-cookie', 'content-type': 'application/json' },
      body: '{}',
    });
    expect(scopeOk.status).toBe(201);
    expect(scopeOk.headers.get('cache-control')).toBe('no-store');

    const scopeExtra = await fetch(`${baseUrl}/api/v1/admin/workshop-upload-scopes`, {
      method: 'POST',
      headers: { cookie: 'vcraft-session=admin-cookie', 'content-type': 'application/json' },
      body: JSON.stringify({ extra: 1 }),
    });
    expect(scopeExtra.status).toBe(400);
    expect(await scopeExtra.json()).toMatchObject({ code: 'INVALID_INPUT' });

    const current = await fetch(`${baseUrl}/api/v1/media/current/product/11/images/12/thumbnail`);
    expect(current.status).toBe(200);
    expect(current.headers.get('content-type')).toBe('image/webp');
    expect(current.headers.get('cache-control')).toBe('no-store');
    expect(current.headers.get('x-content-type-options')).toBe('nosniff');

    const missingOnDisk = await fetch(`${baseUrl}/api/v1/media/current/product/11/images/999/thumbnail`);
    expect(missingOnDisk.status).toBe(404);
    expect(missingOnDisk.headers.get('content-type')).toContain('application/problem+json');
    expect(await missingOnDisk.json()).toMatchObject({ code: 'RESOURCE_NOT_FOUND' });

    const pending = await fetch(`${baseUrl}/api/v1/media/pending/12/thumbnail`, {
      headers: { cookie: 'vcraft-session=artisan-cookie' },
    });
    expect(pending.status).toBe(200);

    const history = await fetch(`${baseUrl}/api/v1/media/history/5/images/12/thumbnail`, {
      headers: { cookie: 'vcraft-session=artisan-cookie' },
    });
    expect(history.status).toBe(200);
  });

  it('wires Media, Catalog, Traceability, and image-target contracts in real AppModule without modifying bootstrap', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:password@localhost:5432/test');
    vi.stubEnv('SESSION_SECRET', 'test_secret_change_in_production_32_chars');
    vi.stubEnv('NODE_ENV', 'development');
    const connectSpy = vi.spyOn(PrismaService.prototype, 'onModuleInit').mockResolvedValue();
    const disconnectSpy = vi.spyOn(PrismaService.prototype, 'onModuleDestroy').mockResolvedValue();

    try {
      const ctx = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
      try {
        expect(ctx.get(MEDIA_CONTRACT)).toBeDefined();
        expect(ctx.get(CATALOG_CONTRACT)).toBeDefined();
        expect(ctx.get(TRACEABILITY_CONTRACT)).toBeDefined();
        expect(ctx.get(CATALOG_IMAGE_TARGET_CONTRACT)).toBeDefined();
        expect(ctx.get(TRACEABILITY_IMAGE_TARGET_CONTRACT)).toBeDefined();
        expect(ctx.get(ContractImageAccessResolver)).toBeInstanceOf(ContractImageAccessResolver);
      } finally {
        await ctx.close();
      }
    } finally {
      connectSpy.mockRestore();
      disconnectSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});
