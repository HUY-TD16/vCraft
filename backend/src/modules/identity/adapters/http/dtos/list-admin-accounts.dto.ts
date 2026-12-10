import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';
import { PaginationQuerySchema } from '../../../../../common/validators/common-schemas';

export const ListAdminAccountsQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().optional(),
  role: z.enum(['buyer', 'artisan']).optional(),
});

export class ListAdminAccountsQueryDto extends createZodDto(ListAdminAccountsQuerySchema) {}
