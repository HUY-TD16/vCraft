import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedActor, Id } from '../../common/application/types/contract-types';
import { BusinessRuleException } from '../../common/domain/errors/business-rule.exception';
import { toBigIntId } from '../../common/application/helpers/find-or-throw';
import { PrismaTransactionRunner } from '../../infrastructure/database/transactions/prisma-transaction-runner';
import {
  IDENTITY_CONTRACT,
  type IIdentityContract,
} from '../../modules/identity/public/contracts/identity.contract';
import {
  PASSWORD_HASHER,
  type IPasswordHasher,
} from '../../modules/identity/application/ports/password-hasher.port';
import { generateTemporaryPassword } from '../../modules/identity/adapters/crypto/password-generator';
import { TEMP_PASSWORD_DURATION_MS } from '../../modules/identity/domain/entities/account.entity';
import { toCreatedArtisanDto } from '../../modules/identity/adapters/http/mappers/identity.mapper';
import {
  WORKSHOP_CONTRACT,
  type IWorkshopContract,
} from '../../modules/workshops/public/contracts/workshop.contract';
import {
  MEDIA_CONTRACT,
  type IMediaContract,
} from '../../modules/media/public/contracts/media.contract';

const WORKSHOP_STORAGE_QUOTA_BYTES = 2_147_483_648n;

export interface RegisterArtisanInput {
  username: string;
  workshop_name: string;
  address?: string | null;
  story?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  image_ids?: readonly Id[];
  initial_workshop_key?: string | null;
}

@Injectable()
export class RegisterArtisanWorkflow {
  constructor(
    @Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner,
    @Inject(IDENTITY_CONTRACT) private readonly identityContract: IIdentityContract,
    @Inject(WORKSHOP_CONTRACT) private readonly workshopContract: IWorkshopContract,
    @Inject(MEDIA_CONTRACT) private readonly mediaContract: IMediaContract,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: IPasswordHasher,
  ) {}

  async execute(actor: AuthenticatedActor, input: RegisterArtisanInput) {
    if (actor.role !== 'admin') {
      throw new BusinessRuleException('PERMISSION_DENIED');
    }

    const imageIds = input.image_ids ?? [];
    if (imageIds.length > 0 && !input.initial_workshop_key) {
      throw new BusinessRuleException('INVALID_INPUT');
    }

    const tempPassword = generateTemporaryPassword(16);
    const passwordHash = await this.passwordHasher.hash(tempPassword);
    const expiresAt = new Date(Date.now() + TEMP_PASSWORD_DURATION_MS);
    const workshopName = input.workshop_name.trim();

    return this.runner.run(async tx => {
      await this.identityContract.lockAndAssertAdmin(actor, tx);

      const artisan = await this.identityContract.createArtisan(
        {
          username: input.username,
          passwordHash,
          tempPasswordExpiresAt: expiresAt.toISOString(),
          actor,
        },
        tx,
      );

      const { workshopId } = await this.workshopContract.createWorkshop(
        {
          accountId: artisan.accountId,
          name: workshopName,
          address: input.address?.trim() || null,
          story: input.story?.trim() || null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          actor,
        },
        tx,
      );

      if (input.initial_workshop_key) {
        await this.mediaContract.attachInitialWorkshopScope(
          {
            initialWorkshopKey: input.initial_workshop_key,
            workshopId,
            imageIds,
            actor,
          },
          tx,
        );
      } else {
        await this.runner.getClient(tx).storageQuota.create({
          data: {
            workshop_id: toBigIntId(workshopId),
            limit_bytes: WORKSHOP_STORAGE_QUOTA_BYTES,
            used_bytes: 0n,
            reserved_bytes: 0n,
          },
        });
      }

      return toCreatedArtisanDto(
        artisan,
        { id: workshopId, name: workshopName },
        tempPassword,
        expiresAt,
      );
    });
  }
}
