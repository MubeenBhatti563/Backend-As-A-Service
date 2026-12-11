import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const updateProjectSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Use at least 3 characters')
      .max(40, 'Use 40 characters or fewer')
      .regex(
        /^[a-z0-9]+(-[a-z0-9]+)*$/,
        'Use lowercase letters, numbers and single hyphens (e.g. my-saas-app)',
      )
      .optional(),
    description: z
      .string()
      .trim()
      .max(200, 'Use 200 characters or fewer')
      .optional(),
  })
  .refine(
    (value) => value.name !== undefined || value.description !== undefined,
    { message: 'Provide at least one project field to update' },
  );

export class UpdateProjectSettingsDto extends createZodDto(
  updateProjectSettingsSchema,
) {}

export const createProjectApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Key name must contain at least 2 characters')
    .max(50, 'Key name cannot exceed 50 characters'),
  role: z.enum(['anon', 'service']),
});

export class CreateProjectApiKeyDto extends createZodDto(
  createProjectApiKeySchema,
) {}

const ENV_NAME_REGEX = /^[A-Z][A-Z0-9_]{0,99}$/;

export const createProjectEnvVarSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(
      ENV_NAME_REGEX,
      'Use uppercase letters, numbers, and underscores starting with a letter (e.g. STRIPE_SECRET)',
    ),
  value: z
    .string()
    .min(1, 'Value cannot be empty')
    .max(4096, 'Value cannot exceed 4,096 characters'),
  visibility: z.enum(['Secret', 'Public']).default('Secret'),
});

export class CreateProjectEnvVarDto extends createZodDto(
  createProjectEnvVarSchema,
) {}

export const updateProjectEnvVarSchema = z
  .object({
    name: z
      .string()
      .trim()
      .regex(
        ENV_NAME_REGEX,
        'Use uppercase letters, numbers, and underscores starting with a letter',
      )
      .optional(),
    value: z
      .string()
      .min(1, 'Value cannot be empty')
      .max(4096, 'Value cannot exceed 4,096 characters')
      .optional(),
    visibility: z.enum(['Secret', 'Public']).optional(),
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.value !== undefined ||
      v.visibility !== undefined,
    { message: 'Provide at least one field to update' },
  );

export class UpdateProjectEnvVarDto extends createZodDto(
  updateProjectEnvVarSchema,
) {}
