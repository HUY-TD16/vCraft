import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedActor } from '../../../src/common/application/types/contract-types';
import type { PrismaTransactionRunner } from '../../../src/infrastructure/database/transactions/prisma-transaction-runner';
import type { IIdentityContract } from '../../../src/modules/identity/public/contracts/identity.contract';
import type { IWorkshopContract } from '../../../src/modules/workshops/public/contracts/workshop.contract';
import type { IMediaContract } from '../../../src/modules/media/public/contracts/media.contract';
import type { IPasswordHasher } from '../../../src/modules/identity/application/ports/password-hasher.port';
import { RegisterArtisanWorkflow } from '../../../src/workflows/register-artisan/register-artisan.workflow';

describe('RegisterArtisanWorkflow', () => {
  const adminActor: AuthenticatedActor = {
    accountId: '99',
    role: 'admin',
    workshopId: null,
    authVersion: 1,
    sessionId: 'admin-sess',
    sessionLevel: 'normal',
  };

  function createDeps() {
    const tx = {} as any;
    const storageQuotaCreate = vi.fn().mockResolvedValue({});
    const runner = {
      run: vi.fn(async (work: (t: any) => Promise<any>) => work(tx)),
      getClient: vi.fn(() => ({ storageQuota: { create: storageQuotaCreate } })),
    } as unknown as PrismaTransactionRunner;
    const identityContract = {
      resolveSession: vi.fn(),
      lockAndAssertAdmin: vi.fn().mockResolvedValue(undefined),
      createArtisan: vi.fn().mockResolvedValue({ accountId: '2005', username: 'artisan_qv' }),
    } as unknown as IIdentityContract;
    const workshopContract = {
      lockAndAssertActive: vi.fn(),
      getWorkshopSummary: vi.fn(),
      createWorkshop: vi.fn().mockResolvedValue({ workshopId: '305' }),
      changeStatus: vi.fn(),
      getProfileImageAccess: vi.fn(),
    } as unknown as IWorkshopContract;
    const mediaContract = {
      replaceImages: vi.fn(),
      retainHistoryImages: vi.fn(),
      attachInitialWorkshopScope: vi.fn().mockResolvedValue(undefined),
      getImageDto: vi.fn(),
    } as unknown as IMediaContract;
    const passwordHasher: IPasswordHasher = {
      hash: vi.fn(async (p: string) => `hashed:${p}`),
      verify: vi.fn(),
    };

    const workflow = new RegisterArtisanWorkflow(
      runner,
      identityContract,
      workshopContract,
      mediaContract,
      passwordHasher,
    );

    return {
      workflow,
      runner,
      identityContract,
      workshopContract,
      mediaContract,
      passwordHasher,
      storageQuotaCreate,
    };
  }

  it('creates artisan, workshop, and 2 GiB StorageQuota directly when no initial_workshop_key is provided', async () => {
    const { workflow, identityContract, workshopContract, mediaContract, storageQuotaCreate } =
      createDeps();

    const result = await workflow.execute(adminActor, {
      username: 'artisan_qv',
      workshop_name: 'Xưởng Gốm Quang Vinh',
      address: 'Bát Tràng, Gia Lâm',
      story: 'Làng nghề truyền thống',
      latitude: 20.977,
      longitude: 105.915,
    });

    expect(identityContract.lockAndAssertAdmin).toHaveBeenCalledTimes(1);
    expect(identityContract.createArtisan).toHaveBeenCalledTimes(1);
    expect(workshopContract.createWorkshop).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: '2005',
        name: 'Xưởng Gốm Quang Vinh',
        address: 'Bát Tràng, Gia Lâm',
        story: 'Làng nghề truyền thống',
        latitude: 20.977,
        longitude: 105.915,
      }),
      expect.anything(),
    );
    expect(mediaContract.attachInitialWorkshopScope).not.toHaveBeenCalled();
    expect(storageQuotaCreate).toHaveBeenCalledWith({
      data: {
        workshop_id: 305n,
        limit_bytes: 2_147_483_648n,
        used_bytes: 0n,
        reserved_bytes: 0n,
      },
    });
    expect(result.account_id).toBe('2005');
    expect(result.workshop_id).toBe('305');
    expect(result.temporary_password.length).toBeGreaterThanOrEqual(16);
  });

  it('delegates quota transfer and image attachment to mediaContract when initial_workshop_key is provided', async () => {
    const { workflow, mediaContract, storageQuotaCreate } = createDeps();
    const scopeKey = '11111111-1111-4111-8111-111111111111';

    await workflow.execute(adminActor, {
      username: 'artisan_qv',
      workshop_name: 'Xưởng Gốm Quang Vinh',
      image_ids: ['501', '502'],
      initial_workshop_key: scopeKey,
    });

    expect(mediaContract.attachInitialWorkshopScope).toHaveBeenCalledWith(
      {
        initialWorkshopKey: scopeKey,
        workshopId: '305',
        imageIds: ['501', '502'],
        actor: adminActor,
      },
      expect.anything(),
    );
    expect(storageQuotaCreate).not.toHaveBeenCalled();
  });

  it('rejects non-admin actors with PERMISSION_DENIED', async () => {
    const { workflow } = createDeps();
    const buyerActor: AuthenticatedActor = { ...adminActor, role: 'buyer' };

    await expect(
      workflow.execute(buyerActor, {
        username: 'artisan_qv',
        workshop_name: 'Xưởng Gốm',
      }),
    ).rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
  });

  it('rejects image_ids without initial_workshop_key with INVALID_INPUT', async () => {
    const { workflow } = createDeps();

    await expect(
      workflow.execute(adminActor, {
        username: 'artisan_qv',
        workshop_name: 'Xưởng Gốm',
        image_ids: ['501'],
      }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
});
