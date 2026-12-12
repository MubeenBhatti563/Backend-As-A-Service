import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SessionAuthGuard } from '../auth/guards/session.guard';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ClientDataController } from './client-data.controller';

describe('ClientDataController authentication', () => {
  it('bypasses session auth while retaining the API-key guard', () => {
    const reflector = new Reflector();
    const sessionGuard = new SessionAuthGuard(reflector);
    const handler = () => undefined;
    const context = {
      getClass: () => ClientDataController,
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ session: null }),
      }),
    } as unknown as ExecutionContext;

    expect(sessionGuard.canActivate(context)).toBe(true);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ClientDataController),
    ).toContain(ApiKeyGuard);
  });
});
