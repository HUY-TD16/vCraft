import { InvalidCatalogInputError, InvalidCatalogStateError } from '../errors/catalog-domain.errors';
import { assertProductCanBeDeleted } from '../policies/product.policy';
import { assertProductStatus, type ProductStatus } from '../value-objects/product-status';

export const PRODUCT_NAME_MAX_LENGTH = 300;
export const PRODUCT_MAX_IMAGES = 10;
export const PRODUCT_MAX_PRICE = 999_999_999_999_999;
export type CatalogBatchStatus = 'draft' | 'published';

export interface ProductProps {
  readonly id: string;
  readonly workshop_id: string;
  readonly batch_id: string;
  readonly category_id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly status: ProductStatus;
  readonly published_at: Date | null;
  readonly created_at: Date;
  readonly updated_at: Date;
  /** Image relations belong to Media; this list contains their public IDs only. */
  readonly image_ids: readonly string[];
}

export interface ProductWrite {
  readonly batch_id: string;
  readonly category_id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly image_ids: readonly string[];
}

function positiveId(value: string, field: string): string {
  if (!/^\d+$/.test(value) || BigInt(value) <= 0n) {
    throw new InvalidCatalogInputError(`${field} must be a positive decimal ID.`, { field });
  }
  return BigInt(value).toString();
}

function validDate(value: Date, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new InvalidCatalogInputError(`${field} must be a valid Date.`, { field });
  }
  return new Date(value.getTime());
}

function normalizedWrite(value: ProductWrite): ProductWrite {
  const name = value.name.trim();
  if (name.length === 0 || name.length > PRODUCT_NAME_MAX_LENGTH) {
    throw new InvalidCatalogInputError(
      `Product name must contain 1 to ${PRODUCT_NAME_MAX_LENGTH} characters.`,
      { field: 'name' },
    );
  }
  if (!Number.isSafeInteger(value.price) || value.price < 1 || value.price > PRODUCT_MAX_PRICE) {
    throw new InvalidCatalogInputError('price must be a positive whole VND amount.', {
      field: 'price',
    });
  }
  const imageIds = value.image_ids.map((id) => positiveId(id, 'image_ids'));
  if (imageIds.length > PRODUCT_MAX_IMAGES) {
    throw new InvalidCatalogInputError(`A product can have at most ${PRODUCT_MAX_IMAGES} images.`, {
      field: 'image_ids',
    });
  }
  if (new Set(imageIds).size !== imageIds.length) {
    throw new InvalidCatalogInputError('image_ids cannot contain duplicates.', { field: 'image_ids' });
  }
  imageIds.sort((left, right) => {
    const leftId = BigInt(left);
    const rightId = BigInt(right);
    return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
  });
  return {
    batch_id: positiveId(value.batch_id, 'batch_id'),
    category_id: positiveId(value.category_id, 'category_id'),
    name,
    price: value.price,
    description: value.description?.trim() || null,
    image_ids: Object.freeze(imageIds),
  };
}

function assertPublishable(write: ProductWrite, batchStatus: CatalogBatchStatus): void {
  if (batchStatus !== 'published') {
    throw new InvalidCatalogStateError('A product requires a published batch before publication.', {
      entity: 'Product',
      field: 'batch_id',
    });
  }
  if (write.image_ids.length < 1) {
    throw new InvalidCatalogStateError('A product requires at least one image before publication.', {
      entity: 'Product',
      field: 'image_ids',
    });
  }
}

export class Product {
  readonly id: string;
  readonly workshop_id: string;
  readonly batch_id: string;
  readonly category_id: string;
  readonly name: string;
  readonly price: number;
  readonly description: string | null;
  readonly status: ProductStatus;
  readonly published_at: Date | null;
  readonly created_at: Date;
  readonly updated_at: Date;
  readonly image_ids: readonly string[];

  private constructor(props: ProductProps) {
    this.id = positiveId(props.id, 'id');
    this.workshop_id = positiveId(props.workshop_id, 'workshop_id');
    const write = normalizedWrite(props);
    this.batch_id = write.batch_id;
    this.category_id = write.category_id;
    this.name = write.name;
    this.price = write.price;
    this.description = write.description;
    assertProductStatus(props.status);
    this.status = props.status;
    this.published_at = props.published_at === null ? null : validDate(props.published_at, 'published_at');
    if ((this.status === 'draft') !== (this.published_at === null)) {
      throw new InvalidCatalogInputError(
        'Draft products have no published_at; published or hidden products require it.',
        { field: 'published_at' },
      );
    }
    this.created_at = validDate(props.created_at, 'created_at');
    this.updated_at = validDate(props.updated_at, 'updated_at');
    this.image_ids = write.image_ids;
    Object.freeze(this);
  }

  static create(input: Omit<ProductProps, 'status' | 'published_at'>): Product {
    return new Product({ ...input, status: 'draft', published_at: null });
  }

  static reconstitute(props: ProductProps): Product {
    return new Product(props);
  }

  update(input: {
    readonly write: ProductWrite;
    readonly currentBatchStatus: CatalogBatchStatus;
    readonly selectedBatchStatus: CatalogBatchStatus;
    readonly now: Date;
  }): Product {
    const write = normalizedWrite(input.write);
    if (input.currentBatchStatus === 'published' && write.batch_id !== this.batch_id) {
      throw new InvalidCatalogStateError('A product cannot change batches after its current batch is published.', {
        entity: 'Product',
        field: 'batch_id',
      });
    }
    if (this.status !== 'draft') assertPublishable(write, input.selectedBatchStatus);
    const now = validDate(input.now, 'now');
    return new Product({ ...this, ...write, updated_at: now });
  }

  publish(input: { readonly batchStatus: CatalogBatchStatus; readonly now: Date }): Product {
    const write: ProductWrite = this;
    assertPublishable(write, input.batchStatus);
    if (this.status === 'published') return this;
    const now = validDate(input.now, 'now');
    return new Product({
      ...this,
      status: 'published',
      published_at: this.published_at ?? now,
      updated_at: now,
    });
  }

  hide(now: Date): Product {
    if (this.status === 'draft') {
      throw new InvalidCatalogStateError('A draft product cannot be hidden.', {
        entity: 'Product',
        field: 'status',
      });
    }
    if (this.status === 'hidden') return this;
    const updatedAt = validDate(now, 'now');
    return new Product({ ...this, status: 'hidden', updated_at: updatedAt });
  }

  assertCanDelete(isReferenced: boolean): void {
    assertProductCanBeDeleted({ status: this.status, isReferenced });
  }
}
