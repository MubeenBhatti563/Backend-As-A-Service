import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const projectUserAdminListQuerySchema = z
  .object({
    q: z.string().trim().max(254).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  })
  .strict();

export class ProjectUserAdminListQueryDto extends createZodDto(
  projectUserAdminListQuerySchema,
) {}
