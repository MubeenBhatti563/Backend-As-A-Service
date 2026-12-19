import { UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ApiKeyGuard } from '../project/guards/api-key.guard';
import type { FastifyRequest } from 'fastify';
import { ClientStorageController } from './storage.controller';
import { StorageService } from './storage.service';

describe('ClientStorageController', () => {
  const storageService = {
    listProjectUserFiles: jest.fn(),
  };
  let controller: ClientStorageController;

  beforeEach(() => {
    jest.clearAllMocks();
    storageService.listProjectUserFiles.mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    controller = new ClientStorageController(
      storageService as unknown as StorageService,
    );
  });

  it('is API-key guarded and marked public to bypass dashboard-session auth', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, ClientStorageController)).toBe(
      true,
    );
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ClientStorageController),
    ).toContain(ApiKeyGuard);
  });

  it('rejects anonymous access to project-user storage operations', () => {
    const request = {
      apiKeyContext: {
        projectId: 'project-1',
        schemaName: 'proj_abc',
        role: 'anon',
        apiKeyId: 'key-1',
        apiKeyRole: 'anon',
      },
    } as FastifyRequest;

    expect(() =>
      controller.listFiles('project-1', 'bucket-1', request),
    ).toThrow(UnauthorizedException);
    expect(storageService.listProjectUserFiles).not.toHaveBeenCalled();
  });

  it('passes the verified project-user ID to storage ownership checks', async () => {
    const request = {
      apiKeyContext: {
        projectId: 'project-1',
        schemaName: 'proj_abc',
        role: 'authenticated',
        apiKeyId: 'key-1',
        apiKeyRole: 'anon',
        userId: 'user-1',
      },
    } as FastifyRequest;

    await controller.listFiles(
      'project-1',
      'bucket-1',
      request,
      undefined,
      '10',
      'avatar',
    );

    expect(storageService.listProjectUserFiles).toHaveBeenCalledWith(
      'project-1',
      'user-1',
      'bucket-1',
      { cursor: undefined, limit: 10, query: 'avatar' },
    );
  });
});
