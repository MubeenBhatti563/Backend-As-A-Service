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

export const projectUserAdminCreateSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(12).max(128),
  })
  .strict();

export class ProjectUserAdminCreateDto extends createZodDto(
  projectUserAdminCreateSchema,
) {}

export const projectUserAdminUpdateSchema = z
  .object({
    emailVerified: z.boolean().optional(),
    disabled: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export class ProjectUserAdminUpdateDto extends createZodDto(
  projectUserAdminUpdateSchema,
) {}

export const projectUserAdminPasswordSchema = z
  .object({ password: z.string().min(12).max(128) })
  .strict();

export class ProjectUserAdminPasswordDto extends createZodDto(
  projectUserAdminPasswordSchema,
) {}

export const projectUserAuthSettingsSchema = z
  .object({
    allowSignups: z.boolean().optional(),
    requireEmailVerification: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export class ProjectUserAuthSettingsDto extends createZodDto(
  projectUserAuthSettingsSchema,
) {}

export const projectUserAuthEventQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    userId: z.string().uuid().optional(),
  })
  .strict();

export class ProjectUserAuthEventQueryDto extends createZodDto(
  projectUserAuthEventQuerySchema,
) {}
