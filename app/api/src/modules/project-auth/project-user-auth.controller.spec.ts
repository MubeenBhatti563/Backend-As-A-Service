import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SessionAuthGuard } from '../auth/guards/session.guard';
import { ApiKeyGuard } from '../project/guards/api-key.guard';
import { ProjectUserAuthController } from './project-user-auth.controller';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ProjectUserRecoveryController } from './project-user-recovery.controller';

describe('ProjectUserAuthController authentication', () => {
  it('bypasses dashboard sessions while requiring a project API key', () => {
    const reflector = new Reflector();
    const sessionGuard = new SessionAuthGuard(reflector);
    const handler = () => undefined;
    const context = {
      getClass: () => ProjectUserAuthController,
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ session: null }),
      }),
    } as unknown as ExecutionContext;

    expect(sessionGuard.canActivate(context)).toBe(true);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ProjectUserAuthController),
    ).toContain(ApiKeyGuard);
  });

  it('exposes token-only verification and reset routes without an API-key guard', () => {
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, ProjectUserRecoveryController),
    ).toBe(true);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ProjectUserRecoveryController),
    ).toBeUndefined();
  });
});
