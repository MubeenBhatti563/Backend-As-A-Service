import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ProjectUserAdminController } from './project-user-admin.controller';

describe('ProjectUserAdminController authentication', () => {
  it('keeps dashboard user-management routes behind the platform session guard', () => {
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, ProjectUserAdminController),
    ).not.toBe(true);
  });
});
