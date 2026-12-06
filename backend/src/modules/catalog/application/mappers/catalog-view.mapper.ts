import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, TrustedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { IMediaContract } from '../../../media/public/contracts/media.contract';
import type { Category } from '../../domain/entities/category.entity';
import type {
  CatalogProductRecord,
  CategoryDto,
  OwnProductDto,
  PublicProductDto,
  PublicProductListItemDto,
} from '../dtos/catalog-use-case.dtos';

export function toCategoryDto(category: Category): CategoryDto {
  return Object.freeze({ id: category.id, name: category.name, is_active: category.is_active });
}

function traceUrl(record: CatalogProductRecord): string | null {
  return record.batch.status === 'published' ? `/api/v1/trace/${record.batch.qr_token}` : null;
}

async function productImages(
  record: CatalogProductRecord,
  actorOrNull: AuthenticatedActor | TrustedActor | null,
  tx: TransactionContext,
  media: IMediaContract,
) {
  const images = [];
  for (const imageId of record.product.image_ids) {
    const image = await media.getImageDto({
      imageId,
      contextType: 'product',
      contextId: record.product.id,
      historyId: null,
      actorOrNull,
    }, tx);
    if (!image) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    images.push(image);
  }
  return Object.freeze(images);
}

export async function toPublicProductListItemDto(
  record: CatalogProductRecord,
  tx: TransactionContext,
  media: IMediaContract,
): Promise<PublicProductListItemDto> {
  const image = record.product.image_ids[0];
  if (image === undefined) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  const imageDto = await media.getImageDto({
    imageId: image,
    contextType: 'product',
    contextId: record.product.id,
    historyId: null,
    actorOrNull: null,
  }, tx);
  if (!imageDto) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  return Object.freeze({
    id: record.product.id,
    name: record.product.name,
    price: record.product.price,
    category: Object.freeze({ ...record.category }),
    workshop: Object.freeze({ ...record.workshop }),
    thumbnail_url: imageDto.thumbnail_url,
  });
}

export async function toPublicProductDto(
  record: CatalogProductRecord,
  tx: TransactionContext,
  media: IMediaContract,
): Promise<PublicProductDto> {
  const trace = traceUrl(record);
  if (trace === null) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  return Object.freeze({
    id: record.product.id,
    name: record.product.name,
    price: record.product.price,
    description: record.product.description,
    category: Object.freeze({ ...record.category }),
    workshop: Object.freeze({ ...record.workshop }),
    images: await productImages(record, null, tx, media),
    batch: Object.freeze({ id: record.batch.id, name: record.batch.name, trace_url: trace }),
  });
}

export async function toOwnProductDto(
  record: CatalogProductRecord,
  actor: AuthenticatedActor,
  tx: TransactionContext,
  media: IMediaContract,
): Promise<OwnProductDto> {
  return Object.freeze({
    id: record.product.id,
    name: record.product.name,
    price: record.product.price,
    description: record.product.description,
    category: Object.freeze({ ...record.category }),
    workshop: Object.freeze({ ...record.workshop }),
    images: await productImages(record, actor, tx, media),
    batch: Object.freeze({ id: record.batch.id, name: record.batch.name, trace_url: traceUrl(record) }),
    status: record.product.status,
    published_at: record.product.published_at?.toISOString() ?? null,
    created_at: record.product.created_at.toISOString(),
    updated_at: record.product.updated_at.toISOString(),
  });
}
