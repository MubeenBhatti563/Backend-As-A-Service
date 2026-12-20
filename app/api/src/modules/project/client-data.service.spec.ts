import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import type { ApiKeyContext } from './api-key-context';
import { ClientDataService } from './client-data.service';

describe('ClientDataService', () => {
  const tx = {
    $executeRawUnsafe: jest.fn(),
    $queryRawUnsafe: jest.fn(),
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };
  const context: ApiKeyContext = {
    projectId: 'project-1',
    schemaName: 'proj_abc',
    role: 'anon',
    apiKeyId: 'key-1',
  };
  const columns = [
    {
      name: 'id',
      writable: true,
      primary: true,
      rlsEnabled: true,
    },
    {
      name: 'name',
      writable: true,
      primary: false,
      rlsEnabled: true,
    },
    {
      name: 'status',
      writable: true,
      primary: false,
      rlsEnabled: true,
    },
    {
      name: 'password_hash',
      writable: true,
      primary: false,
      rlsEnabled: true,
    },
  ];
  let service: ClientDataService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ClientDataService(prisma as unknown as PrismaService);
    tx.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_abc' }]);
      }
      if (sql.includes('FROM pg_attribute')) {
        return Promise.resolve(columns);
      }
      return Promise.resolve([
        { id: '1', name: 'Public row', status: 'active' },
        { id: '2', name: 'More', status: 'active' },
        { id: '3', name: 'Beyond page', status: 'active' },
      ]);
    });
    tx.$executeRawUnsafe.mockResolvedValue(1);
  });

  it('lists filtered, ordered, paginated rows without exposing sensitive columns', async () => {
    const result = await service.list(context, 'records', {
      filters: JSON.stringify([
        { column: 'status', op: 'eq', value: 'active' },
      ]),
      order: 'name.desc',
      limit: 2,
      offset: 4,
    });

    expect(result).toEqual({
      data: [
        { id: '1', name: 'Public row', status: 'active' },
        { id: '2', name: 'More', status: 'active' },
      ],
      pagination: { limit: 2, offset: 4, hasMore: true },
    });
    const selectCall = tx.$queryRawUnsafe.mock.calls[3] as [
      string,
      ...unknown[],
    ];
    expect(selectCall[0]).toContain('"proj_abc"."records"');
    expect(selectCall[0]).not.toContain('password_hash');
    expect(selectCall[0]).toContain('ORDER BY "name" DESC');
    expect(selectCall.slice(1)).toEqual(['active', 3, 4]);
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      1,
      'SET LOCAL ROLE "role_proj_abc"',
    );
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      2,
      'SET LOCAL ROLE "anon_proj_abc"',
    );
  });

  it('rejects filters on sensitive columns', async () => {
    await expect(
      service.list(context, 'records', {
        filters: JSON.stringify([
          { column: 'password_hash', op: 'eq', value: 'nope' },
        ]),
        limit: 100,
        offset: 0,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires RLS for anon keys before querying any table', async () => {
    tx.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_abc' }]);
      }
      if (sql.includes('FROM pg_attribute')) {
        return Promise.resolve(
          columns.map((column) => ({ ...column, rlsEnabled: false })),
        );
      }
      return Promise.resolve([]);
    });

    await expect(
      service.list(context, 'records', { limit: 100, offset: 0 }),
    ).rejects.toThrow('Enable row-level security');
  });

  it('allows service keys to access a table without RLS', async () => {
    const serviceContext = { ...context, role: 'service' as const };
    tx.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_abc' }]);
      }
      if (sql.includes('FROM pg_attribute')) {
        return Promise.resolve(
          columns.map((column) => ({ ...column, rlsEnabled: false })),
        );
      }
      return Promise.resolve([
        { id: '1', name: 'Public row', status: 'active' },
      ]);
    });

    await expect(
      service.list(serviceContext, 'records', { limit: 100, offset: 0 }),
    ).resolves.toMatchObject({ data: [{ id: '1' }] });
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      2,
      'SET LOCAL ROLE "service_proj_abc"',
    );
  });

  it('inserts parameterized values and returns only safe columns', async () => {
    const result = await service.insert(context, 'records', {
      name: 'New row',
    });

    expect(result).toEqual({
      data: { id: '1', name: 'Public row', status: 'active' },
    });
    const insertCall = tx.$queryRawUnsafe.mock.calls[3] as [
      string,
      ...unknown[],
    ];
    expect(insertCall[0]).toContain('INSERT INTO "proj_abc"."records"');
    expect(insertCall[0]).toContain('RETURNING "id", "name", "status"');
    expect(insertCall[0]).not.toContain('password_hash');
    expect(insertCall.slice(1)).toEqual(['New row']);

    await expect(
      service.insert(context, 'records', { password_hash: 'nope' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('maps PostgreSQL RLS insert denials to forbidden instead of internal errors', async () => {
    const rlsError = Object.assign(new Error('Raw query failed'), {
      code: 'P2010',
      meta: {
        code: '42501',
        message:
          'new row violates row-level security policy for table "records"',
      },
    });
    tx.$queryRawUnsafe.mockImplementation((sql: string) => {
      if (sql.includes('owner_role.rolname')) {
        return Promise.resolve([{ rolname: 'role_proj_abc' }]);
      }
      if (sql.includes('FROM pg_attribute')) {
        return Promise.resolve(columns);
      }
      if (sql.includes('INSERT INTO')) {
        return Promise.reject(rlsError);
      }
      return Promise.resolve([]);
    });

    await expect(
      service.insert(context, 'records', { name: 'Blocked row' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('updates by parameterized filters and does not permit primary key edits', async () => {
    const result = await service.update(context, 'records', {
      values: { name: 'Updated' },
      filters: [{ column: 'id', op: 'eq', value: '1' }],
    });

    expect(result).toEqual({ updated: true, affected: 1 });
    const updateCall = tx.$executeRawUnsafe.mock.calls[4] as [
      string,
      ...unknown[],
    ];
    expect(updateCall[0]).toContain('SET "name" = $1');
    expect(updateCall[0]).toContain('WHERE "id" = $2');
    expect(updateCall.slice(1)).toEqual(['Updated', '1']);

    await expect(
      service.update(context, 'records', {
        values: { id: '2' },
        filters: [{ column: 'id', op: 'eq', value: '1' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires a filter for deletes', async () => {
    await expect(
      service.delete(context, 'records', '[]'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.$executeRawUnsafe).toHaveBeenCalledTimes(4);
  });

  it('deletes only rows selected by parameterized filters', async () => {
    const result = await service.delete(
      context,
      'records',
      JSON.stringify([{ column: 'status', op: 'eq', value: 'inactive' }]),
    );

    expect(result).toEqual({ deleted: true, count: 1 });
    expect(tx.$executeRawUnsafe).toHaveBeenLastCalledWith(
      'DELETE FROM "proj_abc"."records"\n         WHERE "status" = $1',
      'inactive',
    );
  });
});
