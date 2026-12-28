import { z } from 'zod';
import { createZodDto, paginationQuery } from '../../../../../common/http/pipes/global-validation.pipe';

const POSITIVE_ID_REGEX = /^[1-9][0-9]{0,18}$/;
export const catalogIdSchema = z
  .string()
  .regex(POSITIVE_ID_REGEX)
  .refine(value => POSITIVE_ID_REGEX.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n);
const productStatus = z.enum(['draft', 'published', 'hidden']);
const productWrite = z.strictObject({
  batch_id: catalogIdSchema,
  category_id: catalogIdSchema,
  name: z.string().trim().min(1).max(300),
  price: z.number().int().positive().max(999_999_999_999_999),
  description: z.string().trim().max(10_000).nullable(),
  image_ids: z.array(catalogIdSchema).max(10),
});

export class CatalogIdParamsDto extends createZodDto(z.strictObject({ id: catalogIdSchema })) {}
export class CategoryCreateDto extends createZodDto(z.strictObject({ name: z.string().trim().min(1).max(100) })) {}
export class CategoryUpdateDto extends createZodDto(z.strictObject({ name: z.string().trim().min(1).max(100), is_active: z.boolean() })) {}
export class PublicCategoryQueryDto extends createZodDto(paginationQuery) {}
export class AdminCategoryQueryDto extends createZodDto(z.strictObject({
  is_active: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationQuery.shape,
})) {}
export class PublicProductQueryDto extends createZodDto(z.strictObject({
  category_id: catalogIdSchema.optional(), workshop_id: catalogIdSchema.optional(), ...paginationQuery.shape,
})) {}
export class ArtisanProductQueryDto extends createZodDto(z.strictObject({
  status: productStatus.optional(),
  category_id: catalogIdSchema.optional(),
  batch_id: catalogIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationQuery.shape,
})) {}
export class ProductCreateDto extends createZodDto(z.strictObject({
  ...productWrite.shape,
  image_ids: productWrite.shape.image_ids.optional().default([]),
})) {}
export class ProductUpdateDto extends createZodDto(productWrite) {}
export class ProductStatusDto extends createZodDto(z.strictObject({ status: z.enum(['published', 'hidden']) })) {}
