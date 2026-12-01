import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';

export const MAX_BIGINT_ID = 9223372036854775807n;
export const MAX_INT32 = 2_147_483_647;
export const MAX_UNIT_PRICE = 999_999_999_999_999;

export const positiveBigIntIdSchema = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .refine(
    (val) => {
      try {
        const parsed = BigInt(val);
        return parsed > 0n && parsed <= MAX_BIGINT_ID;
      } catch {
        return false;
      }
    },
    { message: 'ID exceeds the 64-bit signed integer range.' },
  );

export const positiveVersionSchema = z.int().min(1).max(MAX_INT32);

export const entityIdParamSchema = z.strictObject({
  id: positiveBigIntIdSchema,
});

export class EntityIdParamDto extends createZodDto(entityIdParamSchema) {}

export const recipientParamSchema = z.strictObject({
  id: positiveBigIntIdSchema,
  recipientId: positiveBigIntIdSchema,
});

export class RecipientParamDto extends createZodDto(recipientParamSchema) {}
