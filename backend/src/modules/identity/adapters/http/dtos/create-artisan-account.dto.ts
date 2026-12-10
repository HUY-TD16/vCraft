import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';
import { NumericIdSchema } from '../../../../../common/validators/common-schemas';

export const CreateArtisanAccountSchema = z
  .strictObject({
    username: z.string().trim().min(4).max(32).regex(/^[a-zA-Z0-9._]+$/),
    workshop_name: z.string().trim().min(2).max(200),
    address: z.string().trim().max(500).nullable().optional(),
    story: z.string().trim().max(5000).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    image_ids: z.array(NumericIdSchema).default([]),
    initial_workshop_key: z.string().uuid().nullable().optional(),
  })
  .refine(
    data => {
      const hasLat = data.latitude !== null && data.latitude !== undefined;
      const hasLng = data.longitude !== null && data.longitude !== undefined;
      return (hasLat && hasLng) || (!hasLat && !hasLng);
    },
    {
      message: 'Latitude and longitude must both be present or both null.',
      path: ['latitude'],
    },
  )
  .refine(
    data => data.image_ids.length === 0 || Boolean(data.initial_workshop_key),
    {
      message: 'initial_workshop_key is required when image_ids is non-empty.',
      path: ['initial_workshop_key'],
    },
  );

export class CreateArtisanAccountDto extends createZodDto(CreateArtisanAccountSchema) {}
