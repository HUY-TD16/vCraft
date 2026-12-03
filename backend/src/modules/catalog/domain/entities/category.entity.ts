import { InvalidCatalogInputError } from '../errors/catalog-domain.errors';

export const CATEGORY_NAME_MAX_LENGTH = 100;

export interface CategoryProps {
  readonly id: string;
  readonly name: string;
  readonly is_active: boolean;
  readonly created_at: Date;
  readonly updated_at: Date;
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

function normalizedName(value: string): string {
  const name = value.trim();
  if (name.length === 0 || name.length > CATEGORY_NAME_MAX_LENGTH) {
    throw new InvalidCatalogInputError(
      `Category name must contain 1 to ${CATEGORY_NAME_MAX_LENGTH} characters.`,
      { field: 'name' },
    );
  }
  return name;
}

export class Category {
  readonly id: string;
  readonly name: string;
  readonly is_active: boolean;
  readonly created_at: Date;
  readonly updated_at: Date;

  private constructor(props: CategoryProps) {
    this.id = positiveId(props.id, 'id');
    this.name = normalizedName(props.name);
    if (typeof props.is_active !== 'boolean') {
      throw new InvalidCatalogInputError('is_active must be a boolean.', { field: 'is_active' });
    }
    this.is_active = props.is_active;
    this.created_at = validDate(props.created_at, 'created_at');
    this.updated_at = validDate(props.updated_at, 'updated_at');
    Object.freeze(this);
  }

  static reconstitute(props: CategoryProps): Category {
    return new Category(props);
  }

  rename(name: string, now: Date): Category {
    return new Category({ ...this, name, updated_at: now });
  }

  setActive(isActive: boolean, now: Date): Category {
    return new Category({ ...this, is_active: isActive, updated_at: now });
  }
}
