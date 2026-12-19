import { BadRequestException } from '@nestjs/common';

export const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/;
export const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

export const SQL_TYPES: Record<string, string> = {
  text: 'TEXT',
  integer: 'INTEGER',
  bigint: 'BIGINT',
  boolean: 'BOOLEAN',
  uuid: 'UUID',
  timestamptz: 'TIMESTAMPTZ',
  jsonb: 'JSONB',
};

export const CAST_TYPES: Record<string, string> = {
  text: 'TEXT',
  'character varying': 'TEXT',
  integer: 'INTEGER',
  bigint: 'BIGINT',
  boolean: 'BOOLEAN',
  uuid: 'UUID',
  jsonb: 'JSONB',
  'timestamp with time zone': 'TIMESTAMPTZ',
  'timestamp without time zone': 'TIMESTAMP',
  date: 'DATE',
  numeric: 'NUMERIC',
  'double precision': 'DOUBLE PRECISION',
  real: 'REAL',
};

export const isSensitiveColumn = (name: string) =>
  /password|secret|token|api[_]?key|private[_]?key/i.test(name);

export const normalizedType = (type: string) =>
  type
    .toLowerCase()
    .replace(/\(\d+(?:,\s*\d+)?\)/g, '')
    .trim();

export const castTypeFor = (type: string) => CAST_TYPES[normalizedType(type)];

export const isManagedTimestamp = (
  name: string,
  type: string,
  hasDefault: boolean,
) =>
  hasDefault &&
  ['created_at', 'updated_at'].includes(name) &&
  normalizedType(type).startsWith('timestamp');

export function prettyBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = -1;
  do {
    value /= 1024;
    unit += 1;
  } while (value >= 1024 && unit < units.length - 1);
  return `${Number(value.toFixed(2))} ${units[unit]}`;
}

export function formatColumnType(rawType: string): string {
  const lower = rawType.toLowerCase();
  if (lower.startsWith('character varying') || lower.startsWith('varchar'))
    return 'varchar';
  if (
    lower.startsWith('timestamp with time zone') ||
    lower.startsWith('timestamptz')
  )
    return 'timestamptz';
  if (lower.startsWith('timestamp without time zone')) return 'timestamp';
  if (lower === 'integer' || lower === 'int4') return 'integer';
  if (lower === 'bigint' || lower === 'int8') return 'bigint';
  if (lower === 'smallint' || lower === 'int2') return 'smallint';
  if (lower.startsWith('numeric')) return 'numeric';
  return lower.replace(/\(\d+(?:,\s*\d+)?\)/g, '').trim();
}

export function cellKind(type: string, name: string) {
  const lower = type.toLowerCase();
  if (name === 'id' || lower === 'uuid') return 'uuid';
  if (
    name === 'created_at' ||
    name === 'updated_at' ||
    lower.includes('timestamp')
  )
    return 'timestamp';
  if (name === 'role') return 'role';
  if (name.includes('status') || lower === 'boolean') return 'status';
  return name === 'name' || name === 'email' ? 'primary' : 'secondary';
}

export const SQL_RESULT_ROW_LIMIT = 500;

export const RESTRICTED_SQL_PATTERNS = [
  /\bALTER\s+SYSTEM\b/i,
  /\bDROP\s+DATABASE\b/i,
  /\bCREATE\s+DATABASE\b/i,
  /\bCOPY\b.*\bPROGRAM\b/is,
  /\bpg_read_(?:binary_)?file\b/i,
  /\bpg_write_file\b/i,
  /\bpg_ls_dir\b/i,
  /\bpg_stat_file\b/i,
  /\bpg_terminate_backend\b/i,
  /\bpg_cancel_backend\b/i,
  /\bpg_reload_conf\b/i,
  /\blo_(?:import|export)\b/i,
  /\bdblink(?:_exec|_connect|_send_query)?\b/i,
  /\bRESET\s+ROLE\b/i,
  /\bSET\s+(?:LOCAL\s+|SESSION\s+)?(?:ROLE|SESSION\s+AUTHORIZATION)\b/i,
];

export const POLICY_RESTRICTED_PATTERNS = [
  ...RESTRICTED_SQL_PATTERNS,
  /\bpg_sleep\b/i,
];

export function analyzeSqlStatement(sql: string): {
  withoutComments: string;
  withoutCommentsOrStrings: string;
} {
  let withoutComments = '';
  let withoutCommentsOrStrings = '';
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    // Line comment: -- ... \n
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < sql.length && sql[i] !== '\n') i += 1;
      withoutComments += ' ';
      withoutCommentsOrStrings += ' ';
      continue;
    }

    // Block comment (supports nesting): /* ... */
    if (ch === '/' && next === '*') {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') {
          depth += 1;
          i += 2;
        } else if (sql[i] === '*' && sql[i + 1] === '/') {
          depth -= 1;
          i += 2;
        } else {
          i += 1;
        }
      }
      withoutComments += ' ';
      withoutCommentsOrStrings += ' ';
      continue;
    }

    // Single-quoted string literal
    if (ch === "'") {
      let literal = "'";
      i += 1;
      while (i < sql.length) {
        literal += sql[i];
        if (sql[i] === "'" && sql[i + 1] === "'") {
          literal += sql[i + 1];
          i += 2;
        } else if (sql[i] === "'") {
          i += 1;
          break;
        } else {
          i += 1;
        }
      }
      withoutComments += literal;
      withoutCommentsOrStrings += ' ';
      continue;
    }

    // Dollar-quoted string literal: $tag$...$tag$
    if (ch === '$') {
      const tagMatch = /^\$[a-zA-Z_0-9]*\$/.exec(sql.slice(i));
      if (tagMatch) {
        const tag = tagMatch[0];
        const closeIndex = sql.indexOf(tag, i + tag.length);
        if (closeIndex !== -1) {
          const endIndex = closeIndex + tag.length;
          withoutComments += sql.slice(i, endIndex);
          withoutCommentsOrStrings += ' ';
          i = endIndex;
          continue;
        }
      }
    }

    withoutComments += ch;
    withoutCommentsOrStrings += ch;
    i += 1;
  }

  return { withoutComments, withoutCommentsOrStrings };
}

export function isRowReturningSql(
  withoutComments: string,
  withoutCommentsOrStrings: string,
): boolean {
  const head = withoutComments.replace(/^[\s(]+/, '');
  if (/^(SELECT|WITH|EXPLAIN|SHOW|VALUES|TABLE)\b/i.test(head)) {
    return true;
  }
  return /\bRETURNING\b/i.test(withoutCommentsOrStrings);
}

export function extractSqlCommandName(withoutComments: string): string {
  const match = /^[a-zA-Z_]+/.exec(withoutComments.trimStart());
  return match ? match[0].toUpperCase() : 'STATEMENT';
}

export function validatePolicyExpression(
  rawExpr: string,
  clause: 'USING' | 'WITH CHECK',
): string {
  const expr = rawExpr.trim();
  const { withoutComments, withoutCommentsOrStrings } =
    analyzeSqlStatement(expr);

  if (!withoutComments.trim()) {
    throw new BadRequestException(
      `Invalid ${clause} expression: expression cannot be empty`,
    );
  }

  if (withoutCommentsOrStrings.includes(';')) {
    throw new BadRequestException(
      `Invalid ${clause} expression: semicolons are not permitted`,
    );
  }

  // Ensure parentheses are balanced outside string literals/comments so the
  // expression cannot break out of USING (...) or WITH CHECK (...).
  let parenDepth = 0;
  for (const ch of withoutCommentsOrStrings) {
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth < 0) {
        throw new BadRequestException(
          `Invalid ${clause} expression: unbalanced parentheses`,
        );
      }
    }
  }
  if (parenDepth !== 0) {
    throw new BadRequestException(
      `Invalid ${clause} expression: unbalanced parentheses`,
    );
  }

  for (const pattern of POLICY_RESTRICTED_PATTERNS) {
    if (pattern.test(withoutCommentsOrStrings)) {
      throw new BadRequestException(
        `Invalid ${clause} expression: contains restricted SQL operation`,
      );
    }
  }

  return expr;
}
