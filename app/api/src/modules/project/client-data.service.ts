import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  RequestTimeoutException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import type { ApiKeyContext } from './api-key-context';
import {
  clientDataFiltersSchema,
  type ClientDataQueryDto,
  type ClientDataUpdateDto,
  type ClientDataInsertDto,
} from './dto/client-data.dto';
import { withTenantRlsContext } from '../../common/utils/tenant-rls-context.util';
import { quoteSqlIdentifier } from '../../common/utils/tenant-database-role.util';

const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/i;
const SENSITIVE_COLUMN = /password|secret|token|api[_]?key|private[_]?key/i;

type Column = {
  name: string;
  writable: boolean;
  primary: boolean;
  rlsEnabled: boolean;
};
type TenantTransaction = Pick<
  Prisma.TransactionClient,
  '$executeRawUnsafe' | '$queryRawUnsafe'
>;

type Filter = {
  column: string;
  op:
    'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'ilike' | 'is' | 'in';
  value?:
    string | number | boolean | null | Array<string | number | boolean | null>;
};

type WhereClause = {
  sql: string;
  params: unknown[];
};

function parseFilters(raw: string | undefined): Filter[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new BadRequestException(
      'filters must be a JSON-encoded array of filter objects',
    );
  }
  const parsed = clientDataFiltersSchema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException('Invalid filter expression');
  }
  return parsed.data as Filter[];
}

function postgresErrorCode(error: unknown, depth = 0): string | undefined {
  if (!error || typeof error !== 'object' || depth > 3) return undefined;
  const record = error as Record<string, unknown>;
  const meta =
    record.meta && typeof record.meta === 'object'
      ? (record.meta as Record<string, unknown>)
      : undefined;
  const candidates = [
    meta?.code,
    meta?.sqlState,
    meta?.sqlstate,
    record.sqlState,
    record.sqlstate,
    record.code,
  ];
  const code = candidates.find(
    (candidate): candidate is string =>
      typeof candidate === 'string' && /^[0-9A-Z]{5}$/.test(candidate),
  );
  if (code) return code;

  const details = [record.message, meta?.message].filter(
    (value): value is string => typeof value === 'string',
  );
  for (const detail of details) {
    const match = /(?:Code|SQLSTATE)\s*[:=]\s*([0-9A-Z]{5})/i.exec(detail);
    if (match?.[1]) return match[1];
  }

  return postgresErrorCode(record.cause, depth + 1);
}

function throwClientSafeError(error: unknown): never {
  const code = postgresErrorCode(error);
  if (code === '42501') {
    throw new ForbiddenException(
      'A row-level security policy or table privilege denied this operation',
    );
  }
  if (code === '23505') {
    throw new ConflictException('A row with these values already exists');
  }
  if (
    [
      '23502',
      '23503',
      '22P02',
      '22003',
      '22007',
      '22008',
      '22001',
      '22023',
      '42804',
    ].includes(code ?? '')
  ) {
    throw new BadRequestException(
      'The supplied values violate the table schema',
    );
  }
  if (code === '57014') {
    throw new RequestTimeoutException(
      'The database query exceeded its time limit',
    );
  }
  throw error;
}

@Injectable()
export class ClientDataService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    context: ApiKeyContext,
    tableName: string,
    query: ClientDataQueryDto,
  ) {
    return this.run(context, async (tx) => {
      const columns = await this.getColumns(
        tx,
        context.schemaName,
        tableName,
        context.role,
      );
      const projection = this.getProjection(columns, query.select);
      const filters = parseFilters(query.filters);
      const where = this.buildWhere(filters, columns);
      const orderBy = this.buildOrderBy(query.order, columns);
      const params = [...where.params, query.limit + 1, query.offset];
      const limitParam = `$${where.params.length + 1}`;
      const offsetParam = `$${where.params.length + 2}`;
      const rows = await tx.$queryRawUnsafe<Array<Record<string, unknown>>>(
        `SELECT ${projection}
         FROM ${quoteSqlIdentifier(context.schemaName)}.${quoteSqlIdentifier(tableName)}
         ${where.sql}
         ${orderBy}
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        ...params,
      );
      const hasMore = rows.length > query.limit;
      return {
        data: hasMore ? rows.slice(0, query.limit) : rows,
        pagination: {
          limit: query.limit,
          offset: query.offset,
          hasMore,
        },
      };
    });
  }

  async insert(
    context: ApiKeyContext,
    tableName: string,
    values: ClientDataInsertDto,
  ) {
    return this.run(context, async (tx) => {
      const columns = await this.getColumns(
        tx,
        context.schemaName,
        tableName,
        context.role,
      );
      const byName = new Map(columns.map((column) => [column.name, column]));
      const names = Object.keys(values);
      for (const name of names) {
        const column = byName.get(name);
        if (!column || !column.writable || SENSITIVE_COLUMN.test(name)) {
          throw new BadRequestException(`Column "${name}" cannot be inserted`);
        }
      }

      const projection = this.getProjection(columns);
      const placeholders = names.map((_, index) => `$${index + 1}`).join(', ');
      const rows = await tx.$queryRawUnsafe<Array<Record<string, unknown>>>(
        `INSERT INTO ${quoteSqlIdentifier(context.schemaName)}.${quoteSqlIdentifier(tableName)}
         (${names.map(quoteSqlIdentifier).join(', ')})
         VALUES (${placeholders})
         RETURNING ${projection}`,
        ...names.map((name) => values[name]),
      );
      return { data: rows[0] ?? null };
    });
  }

  async update(
    context: ApiKeyContext,
    tableName: string,
    request: ClientDataUpdateDto,
  ) {
    return this.run(context, async (tx) => {
      const columns = await this.getColumns(
        tx,
        context.schemaName,
        tableName,
        context.role,
      );
      const byName = new Map(columns.map((column) => [column.name, column]));
      const names = Object.keys(request.values);
      for (const name of names) {
        const column = byName.get(name);
        if (
          !column ||
          !column.writable ||
          column.primary ||
          SENSITIVE_COLUMN.test(name)
        ) {
          throw new BadRequestException(`Column "${name}" cannot be updated`);
        }
      }

      const assignments = names
        .map((name, index) => `${quoteSqlIdentifier(name)} = $${index + 1}`)
        .join(', ');
      const where = this.buildWhere(
        request.filters as Filter[],
        columns,
        names.length + 1,
      );
      const affected = await tx.$executeRawUnsafe(
        `UPDATE ${quoteSqlIdentifier(context.schemaName)}.${quoteSqlIdentifier(tableName)}
         SET ${assignments}
         ${where.sql}`,
        ...names.map((name) => request.values[name]),
        ...where.params,
      );
      return { updated: true, affected };
    });
  }

  async delete(
    context: ApiKeyContext,
    tableName: string,
    rawFilters: string | undefined,
  ) {
    return this.run(context, async (tx) => {
      const columns = await this.getColumns(
        tx,
        context.schemaName,
        tableName,
        context.role,
      );
      const filters = parseFilters(rawFilters);
      if (filters.length === 0) {
        throw new BadRequestException(
          'At least one filter is required to delete rows',
        );
      }
      const where = this.buildWhere(filters, columns);
      const deleted = await tx.$executeRawUnsafe(
        `DELETE FROM ${quoteSqlIdentifier(context.schemaName)}.${quoteSqlIdentifier(tableName)}
         ${where.sql}`,
        ...where.params,
      );
      return { deleted: true, count: deleted };
    });
  }

  private async run<T>(
    context: ApiKeyContext,
    operation: (tx: TenantTransaction) => Promise<T>,
  ): Promise<T> {
    try {
      return await withTenantRlsContext(
        this.prisma,
        context.schemaName,
        context.role,
        context.userId ?? null,
        operation,
      );
    } catch (error) {
      throwClientSafeError(error);
    }
  }

  private async getColumns(
    tx: TenantTransaction,
    schemaName: string,
    tableName: string,
    apiRole: ApiKeyContext['role'],
  ): Promise<Column[]> {
    if (!IDENTIFIER.test(tableName)) {
      throw new BadRequestException('Invalid table name');
    }
    const columns = await tx.$queryRawUnsafe<Column[]>(
      `SELECT
         a.attname AS name,
         (a.attgenerated = '' AND a.attidentity = '') AS writable,
         c.relrowsecurity AS "rlsEnabled",
         EXISTS (
           SELECT 1 FROM pg_index i
           WHERE i.indrelid = c.oid
             AND i.indisprimary
             AND a.attnum = ANY(i.indkey)
         ) AS "primary"
       FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1
         AND c.relname = $2
         AND c.relkind IN ('r', 'p')
         AND a.attnum > 0
         AND NOT a.attisdropped
       ORDER BY a.attnum`,
      schemaName,
      tableName,
    );
    if (columns.length === 0) {
      throw new NotFoundException('Table not found');
    }
    if (apiRole !== 'service' && !columns[0]?.rlsEnabled) {
      throw new ForbiddenException(
        'Enable row-level security before exposing this table to API clients',
      );
    }
    return columns;
  }

  private getProjection(columns: Column[], select?: string): string {
    const visible = columns.filter(
      (column) => !SENSITIVE_COLUMN.test(column.name),
    );
    const selected =
      !select || select.trim() === '*'
        ? visible
        : select.split(',').map((name) => {
            const trimmed = name.trim();
            if (!IDENTIFIER.test(trimmed)) {
              throw new BadRequestException('Invalid selected column');
            }
            const column = columns.find(
              (candidate) => candidate.name === trimmed,
            );
            if (!column || SENSITIVE_COLUMN.test(trimmed)) {
              throw new BadRequestException(
                `Column "${trimmed}" is not available to API clients`,
              );
            }
            return column;
          });
    if (selected.length === 0) {
      throw new BadRequestException(
        'The table has no columns available to API clients',
      );
    }
    if (
      new Set(selected.map((column) => column.name)).size !== selected.length
    ) {
      throw new BadRequestException(
        'Duplicate selected columns are not allowed',
      );
    }
    return selected.map((column) => quoteSqlIdentifier(column.name)).join(', ');
  }

  private buildWhere(
    filters: Filter[],
    columns: Column[],
    firstParameter = 1,
  ): WhereClause {
    const byName = new Map(columns.map((column) => [column.name, column]));
    const params: unknown[] = [];
    const expressions = filters.map((filter) => {
      const column = byName.get(filter.column);
      if (!column || SENSITIVE_COLUMN.test(filter.column)) {
        throw new BadRequestException(
          `Column "${filter.column}" cannot be used in a filter`,
        );
      }
      const identifier = quoteSqlIdentifier(filter.column);
      if (filter.op === 'is') {
        if (filter.value === null) return `${identifier} IS NULL`;
        if (filter.value === true) return `${identifier} IS TRUE`;
        if (filter.value === false) return `${identifier} IS FALSE`;
        throw new BadRequestException('Invalid value for the is operator');
      }
      if (filter.op === 'eq' && filter.value === null) {
        return `${identifier} IS NULL`;
      }
      if (filter.op === 'neq' && filter.value === null) {
        return `${identifier} IS NOT NULL`;
      }
      if (filter.op === 'in') {
        if (!Array.isArray(filter.value) || filter.value.length === 0) {
          throw new BadRequestException(
            'The in operator requires a non-empty array',
          );
        }
        const placeholders = filter.value.map((value) => {
          params.push(value);
          return `$${firstParameter + params.length - 1}`;
        });
        return `${identifier} IN (${placeholders.join(', ')})`;
      }

      const operators: Record<Exclude<Filter['op'], 'is' | 'in'>, string> = {
        eq: '=',
        neq: '<>',
        gt: '>',
        gte: '>=',
        lt: '<',
        lte: '<=',
        like: 'LIKE',
        ilike: 'ILIKE',
      };
      if (filter.value === undefined || Array.isArray(filter.value)) {
        throw new BadRequestException('A scalar filter value is required');
      }
      params.push(filter.value);
      return `${identifier} ${operators[filter.op]} $${firstParameter + params.length - 1}`;
    });

    return {
      sql: expressions.length > 0 ? `WHERE ${expressions.join(' AND ')}` : '',
      params,
    };
  }

  private buildOrderBy(order: string | undefined, columns: Column[]): string {
    if (!order) {
      const primary = columns.find(
        (column) => column.primary && !SENSITIVE_COLUMN.test(column.name),
      );
      return primary ? `ORDER BY ${quoteSqlIdentifier(primary.name)} ASC` : '';
    }

    const terms = order.split(',');
    if (terms.length > 5) {
      throw new BadRequestException('At most five sort columns are allowed');
    }
    const byName = new Map(columns.map((column) => [column.name, column]));
    const clauses = terms.map((term) => {
      const match = /^([a-z_][a-z0-9_]{0,62})\.(asc|desc)$/i.exec(term.trim());
      const column = match ? byName.get(match[1]!) : undefined;
      if (!match || !column || SENSITIVE_COLUMN.test(column.name)) {
        throw new BadRequestException(`Invalid sort expression "${term}"`);
      }
      return `${quoteSqlIdentifier(column.name)} ${match[2]!.toUpperCase()}`;
    });
    return `ORDER BY ${clauses.join(', ')}`;
  }
}
