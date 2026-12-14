import { withTenantRlsContext } from './tenant-rls-context.util';

describe('withTenantRlsContext', () => {
  const tx = {
    $executeRawUnsafe: jest.fn().mockResolvedValue(0),
    $queryRawUnsafe: jest.fn(),
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRawUnsafe.mockResolvedValue([{ rolname: 'role_proj_abc' }]);
  });

  it('sets the isolated anon role and role-only claims within a transaction', async () => {
    const operation = jest.fn().mockResolvedValue([{ id: 'row-1' }]);

    await expect(
      withTenantRlsContext(prisma, 'proj_abc', 'anon', null, operation),
    ).resolves.toEqual([{ id: 'row-1' }]);

    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      1,
      'SET LOCAL ROLE "role_proj_abc"',
    );
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      2,
      'SET LOCAL ROLE "anon_proj_abc"',
    );
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      3,
      'SET LOCAL search_path = "proj_abc"',
    );
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      4,
      "SET LOCAL statement_timeout = '15s'",
    );
    expect(tx.$queryRawUnsafe).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("set_config('request.jwt.claims'"),
      JSON.stringify({ role: 'anon', sub: null }),
      'anon',
    '',
    );
    expect(operation).toHaveBeenCalledWith(tx);
  });

  it('uses the tenant service role with RLS bypass for service keys', async () => {
    await withTenantRlsContext(
      prisma,
      'proj_abc',
      'service',
      null,
      async () => true,
    );

    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      1,
      'SET LOCAL ROLE "role_proj_abc"',
    );
    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      2,
      'SET LOCAL ROLE "service_proj_abc"',
    );
  });

  it('sets verified user identity and authenticated role claims', async () => {
    const userId = 'c0a80101-0000-4000-8000-000000000001';
    await withTenantRlsContext(
      prisma,
      'proj_abc',
      'authenticated',
      userId,
      async () => true,
    );

    expect(tx.$executeRawUnsafe).toHaveBeenNthCalledWith(
      2,
      'SET LOCAL ROLE "authenticated_proj_abc"',
    );
    expect(tx.$queryRawUnsafe).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("set_config('request.jwt.claims'"),
      JSON.stringify({ role: 'authenticated', sub: userId }),
      'authenticated',
      userId,
    );
  });

  it('rejects tenant schemas without a non-superuser owner', async () => {
    tx.$queryRawUnsafe.mockResolvedValueOnce([]);

    await expect(
      withTenantRlsContext(prisma, 'proj_abc', 'anon', null, async () => true),
    ).rejects.toThrow('has no valid owner role');
    expect(tx.$executeRawUnsafe).not.toHaveBeenCalled();
  });
});
