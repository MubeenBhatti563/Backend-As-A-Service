import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const identifier = z.string().regex(/^[a-z_][a-z0-9_]{0,62}$/i);
const scalar = z.union([
  z.string().max(10_000),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);
const filterOperator = z.enum([
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'like',
  'ilike',
  'is',
  'in',
]);

export const clientDataFilterSchema = z
  .object({
    column: identifier,
    op: filterOperator,
    value: z.union([scalar, z.array(scalar).min(1).max(100)]).optional(),
  })
  .strict()
  .superRefine((filter, ctx) => {
    if (filter.op === 'in') {
      if (!Array.isArray(filter.value)) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'The in operator requires an array value',
        });
      }
      return;
    }

    if (Array.isArray(filter.value) || filter.value === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'This operator requires a scalar value',
      });
      return;
    }

    if (
      filter.op === 'is' &&
      filter.value !== null &&
      typeof filter.value !== 'boolean'
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'The is operator accepts only null, true, or false',
      });
    }
    if (
      (filter.op === 'like' || filter.op === 'ilike') &&
      typeof filter.value !== 'string'
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Pattern operators require a string value',
      });
    }
  });

const valuesSchema = z
  .record(identifier, z.unknown())
  .refine((values) => Object.keys(values).length > 0, {
    message: 'At least one column value is required',
  })
  .refine((values) => Object.keys(values).length <= 100, {
    message: 'At most 100 column values are allowed',
  });

export const clientDataFiltersSchema = z.array(clientDataFilterSchema).max(50);

export const clientDataQuerySchema = z
  .object({
    select: z.string().max(2_000).optional(),
    filters: z.string().max(10_000).optional(),
    order: z.string().max(1_000).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  })
  .strict();

export class ClientDataQueryDto extends createZodDto(clientDataQuerySchema) {}

export const clientDataDeleteQuerySchema = z
  .object({
    filters: z.string().max(10_000).optional(),
  })
  .strict();

export class ClientDataDeleteQueryDto extends createZodDto(
  clientDataDeleteQuerySchema,
) {}

export const clientDataInsertSchema = valuesSchema;

export class ClientDataInsertDto extends createZodDto(clientDataInsertSchema) {}

export const clientDataUpdateSchema = z
  .object({
    filters: clientDataFiltersSchema.min(1),
    values: valuesSchema,
  })
  .strict();

export class ClientDataUpdateDto extends createZodDto(clientDataUpdateSchema) {}
