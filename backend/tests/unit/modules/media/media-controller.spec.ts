import { StreamableFile } from '@nestjs/common';
import type { ModuleRef } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionContext } from '../../../../src/common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../src/common/application/types/contract-types';
import { BusinessRuleException } from '../../../../src/common/domain/errors/business-rule.exception';
import { GlobalValidationPipe } from '../../../../src/common/http/pipes/global-validation.pipe';
import { CATALOG_IMAGE_TARGET_CONTRACT } from '../../../../src/modules/catalog/public/contracts/catalog-image-target.contract';
import { ContractImageAccessResolver } from '../../../../src/modules/media/adapters/access/contract-image-access-resolver';
import {
  AdminWorkshopUploadScopesController,
  MediaController,
} from '../../../../src/modules/media/adapters/http/controllers/media.controller';
import {
  CreateUploadScopeBodyDto,
  CurrentImageParamsDto,
  HistoryImageParamsDto,
  MediaUploadBodyDto,
  PendingImageParamsDto,
} from '../../../../src/modules/media/adapters/http/dtos/media.dto';
import {
  StorageObjectNotFoundError,
  type ImageStorage,
} from '../../../../src/modules/media/application/ports/image-storage.port';
import type { GetImageUseCase } from '../../../../src/modules/media/application/use-cases/images/get-image.use-case';
import type { CreateUploadScopeUseCase } from '../../../../src/modules/media/application/use-cases/uploads/create-upload-scope.use-case';
import type { UploadImageUseCase } from '../../../../src/modules/media/application/use-cases/uploads/upload-image.use-case';
import type { IIdentityContract } from '../../../../src/modules/identity/public/contracts/identity.contract';
import { TRACEABILITY_IMAGE_TARGET_CONTRACT } from '../../../../src/modules/traceability/public/contracts/traceability-image-target.contract';
import { WORKSHOP_CONTRACT } from '../../../../src/modules/workshops/public/contracts/workshop.contract';

const artisan: AuthenticatedActor = {
  accountId: '42', role: 'artisan', workshopId: '7', authVersion: 1, sessionId: 'session-1', sessionLevel: 'normal',
};
const admin: AuthenticatedActor = {
  accountId: '99', role: 'admin', workshopId: null, authVersion: 1, sessionId: 'session-admin', sessionLevel: 'normal',
};
const tx = Object.freeze({}) as TransactionContext;

describe('Media HTTP controllers, DTOs, and access resolver', () => {
  let upload: { execute: ReturnType<typeof vi.fn> };
  let getImage: { execute: ReturnType<typeof vi.fn> };
  let storage: { read: ReturnType<typeof vi.fn> };
  let identity: { resolveSession: ReturnType<typeof vi.fn> };
  let controller: MediaController;

  beforeEach(() => {
    upload = {
      execute: vi.fn().mockResolvedValue({
        imageId: '123', contextType: 'workshop_profile', contextId: null,
        unattachedExpiresAt: new Date('2026-12-01T00:00:00.000Z'),
      }),
    };
    getImage = { execute: vi.fn().mockResolvedValue({ key: 'private/display.webp', sizeBytes: 20n, contentType: 'image/webp' }) };
    storage = { read: vi.fn().mockResolvedValue({ pipe: vi.fn() }) };
    identity = { resolveSession: vi.fn().mockResolvedValue(null) };
    controller = new MediaController(
      upload as unknown as UploadImageUseCase,
      getImage as unknown as GetImageUseCase,
      storage as unknown as ImageStorage,
      identity as unknown as IIdentityContract,
      { NODE_ENV: 'development' },
    );
  });

  it('validates upload body and path param DTOs strictly with positive bigint IDs', () => {
    expect(MediaUploadBodyDto.schema.safeParse({
      context_type: 'product', target_workshop_id: '7', context_id: '',
    }).success).toBe(true);
    expect(MediaUploadBodyDto.schema.safeParse({
      context_type: 'product', target_workshop_id: '0',
    }).success).toBe(false);
    expect(MediaUploadBodyDto.schema.safeParse({
      context_type: 'product', target_workshop_id: '7', extra: '1',
    }).success).toBe(false);
    expect(CurrentImageParamsDto.schema.safeParse({
      contextType: 'product', contextId: '10', imageId: '20', variant: 'thumbnail',
    }).success).toBe(true);
    expect(CurrentImageParamsDto.schema.safeParse({
      contextType: 'product', contextId: '0', imageId: '20', variant: 'thumbnail',
    }).success).toBe(false);
    expect(CurrentImageParamsDto.schema.safeParse({
      contextType: 'product', contextId: 'abc', imageId: '20', variant: 'thumbnail',
    }).success).toBe(false);
    expect(PendingImageParamsDto.schema.safeParse({ imageId: '9223372036854775808', variant: 'display' }).success).toBe(false);
    expect(HistoryImageParamsDto.schema.safeParse({ historyId: '5', imageId: '20', variant: 'display' }).success).toBe(true);
    expect(CreateUploadScopeBodyDto.schema.safeParse({}).success).toBe(true);
    expect(CreateUploadScopeBodyDto.schema.safeParse({ unexpected: true }).success).toBe(false);
  });

  it('uploads a workshop image and maps the result into the API DTO', async () => {
    const buffer = new Uint8Array([1, 2, 3]);
    const result = await controller.upload(artisan, { buffer }, {
      context_type: 'workshop_profile', target_workshop_id: '7',
    });

    expect(upload.execute).toHaveBeenCalledWith({
      actor: artisan, file: buffer, contextType: 'workshop_profile', contextId: null,
      target: { kind: 'workshop', workshopId: '7' },
    });
    expect(result).toEqual({
      image_id: '123', context_type: 'workshop_profile', context_id: null,
      thumbnail_url: '/api/v1/media/pending/123/thumbnail',
      display_url: '/api/v1/media/pending/123/display',
      unattached_expires_at: '2026-12-01T00:00:00.000Z',
    });
  });

  it('rejects a missing upload file and invalid context before calling the upload use case', async () => {
    await expect(controller.upload(artisan, undefined, { context_type: 'workshop_profile', target_workshop_id: '7' }))
      .rejects.toBeInstanceOf(BusinessRuleException);
    await expect(controller.upload(artisan, { buffer: new Uint8Array([1]) }, { context_type: 'unknown' as never, target_workshop_id: '7' }))
      .rejects.toBeInstanceOf(BusinessRuleException);
    expect(upload.execute).not.toHaveBeenCalled();
  });

  it('allows admins to upload only through an initial workshop scope', async () => {
    await controller.upload(admin, { buffer: new Uint8Array([1]) }, {
      context_type: 'workshop_profile', initial_workshop_key: 'initial-key',
    });
    expect(upload.execute).toHaveBeenCalledWith(expect.objectContaining({
      actor: admin, target: { kind: 'initial_scope', initialWorkshopKey: 'initial-key' },
    }));

    await expect(controller.upload(admin, { buffer: new Uint8Array([1]) }, {
      context_type: 'certificate', initial_workshop_key: 'initial-key',
    })).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('creates an admin upload scope and returns its HTTP response shape', async () => {
    const createScope = {
      execute: vi.fn().mockResolvedValue({
        initialWorkshopKey: 'initial-key', expiresAt: new Date('2026-12-02T00:00:00.000Z'),
      }),
    };
    const scopesController = new AdminWorkshopUploadScopesController(createScope as unknown as CreateUploadScopeUseCase);

    await expect(scopesController.create(admin, {})).resolves.toEqual({
      initial_workshop_key: 'initial-key', expires_at: '2026-12-02T00:00:00.000Z',
    });
    expect(createScope.execute).toHaveBeenCalledWith({ actor: admin });
  });

  it('streams a pending image with secure response headers after authorization', async () => {
    const response = { setHeader: vi.fn() };
    const result = await controller.pendingImage(artisan, { imageId: '123', variant: 'display' }, response as never);

    expect(result).toBeInstanceOf(StreamableFile);
    expect(getImage.execute).toHaveBeenCalledWith({
      actorOrNull: artisan, source: { kind: 'pending', imageId: '123' }, variant: 'display',
    });
    expect(storage.read).toHaveBeenCalledWith('private/display.webp');
    expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(response.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
  });

  it('maps a missing file on disk to 404 RESOURCE_NOT_FOUND before returning a stream', async () => {
    storage.read.mockRejectedValueOnce(new StorageObjectNotFoundError());
    const response = { setHeader: vi.fn() };

    await expect(controller.pendingImage(artisan, { imageId: '123', variant: 'display' }, response as never))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(response.setHeader).not.toHaveBeenCalled();
  });

  it('streams public current images anonymously and hides invalid variants as not found', async () => {
    const response = { setHeader: vi.fn() };
    await controller.currentImage(
      { contextType: 'workshop_profile', contextId: '7', imageId: '123', variant: 'thumbnail' },
      { cookies: {} } as never,
      response as never,
    );
    expect(getImage.execute).toHaveBeenCalledWith({
      actorOrNull: null,
      source: { kind: 'current', contextType: 'workshop_profile', contextId: '7', imageId: '123' },
      variant: 'thumbnail',
    });

    await expect(controller.pendingImage(artisan, { imageId: '123', variant: 'original' }, response as never))
      .rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('passes history image identifiers and actor to the image use case', async () => {
    const response = { setHeader: vi.fn() };
    await controller.historicalImage(artisan, { historyId: '88', imageId: '123', variant: 'thumbnail' }, response as never);

    expect(getImage.execute).toHaveBeenCalledWith({
      actorOrNull: artisan, source: { kind: 'history', historyId: '88', imageId: '123' }, variant: 'thumbnail',
    });
  });

  it('routes canManageTarget to workshops, catalog, and traceability and fails closed when missing', async () => {
    const workshops = { canManageImageTarget: vi.fn().mockResolvedValue(true) };
    const catalogTargets = { canManageProductImageTarget: vi.fn().mockResolvedValue(true) };
    const traceabilityTargets = { canManageJournalImageTarget: vi.fn().mockResolvedValue(true) };
    const registry = new Map<symbol, unknown>([
      [WORKSHOP_CONTRACT, workshops],
      [CATALOG_IMAGE_TARGET_CONTRACT, catalogTargets],
      [TRACEABILITY_IMAGE_TARGET_CONTRACT, traceabilityTargets],
    ]);
    const moduleRef = {
      get: vi.fn((token: symbol) => {
        if (!registry.has(token)) throw new Error('missing');
        return registry.get(token);
      }),
    } as unknown as ModuleRef;
    const resolver = new ContractImageAccessResolver(moduleRef);

    await expect(resolver.canManageTarget({ contextType: 'workshop_profile', contextId: '7', workshopId: '7' }, tx)).resolves.toBe(true);
    await expect(resolver.canManageTarget({ contextType: 'product', contextId: '11', workshopId: '7' }, tx)).resolves.toBe(true);
    await expect(resolver.canManageTarget({ contextType: 'journal_entry', contextId: '22', workshopId: '7' }, tx)).resolves.toBe(true);
    expect(catalogTargets.canManageProductImageTarget).toHaveBeenCalledWith({ productId: '11', workshopId: '7' }, tx);
    expect(traceabilityTargets.canManageJournalImageTarget).toHaveBeenCalledWith({ entryId: '22', workshopId: '7' }, tx);

    registry.clear();
    await expect(resolver.canManageTarget({ contextType: 'product', contextId: '11', workshopId: '7' }, tx)).resolves.toBe(false);
    await expect(resolver.canManageTarget({ contextType: 'journal_entry', contextId: '22', workshopId: '7' }, tx)).resolves.toBe(false);
  });

  it('validates upload body and image params via GlobalValidationPipe without throwing 500', () => {
    const pipe = new GlobalValidationPipe();
    expect(
      pipe.transform(
        { context_type: 'workshop_profile', target_workshop_id: '7' },
        { type: 'body', metatype: MediaUploadBodyDto },
      ),
    ).toEqual({ context_type: 'workshop_profile', target_workshop_id: '7' });
    expect(
      pipe.transform(
        { imageId: '123', variant: 'thumbnail' },
        { type: 'param', metatype: PendingImageParamsDto },
      ),
    ).toEqual({ imageId: '123', variant: 'thumbnail' });
  });
});
