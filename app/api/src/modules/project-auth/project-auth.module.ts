import { Module } from '@nestjs/common';
import { ProjectModule } from '../project/project.module';
import { ProjectAuthTokensModule } from './project-auth-tokens.module';
import { ProjectUserAdminController } from './project-user-admin.controller';
import { ProjectUserAdminService } from './project-user-admin.service';
import { ProjectUserAuthController } from './project-user-auth.controller';
import { ProjectUserAuthService } from './project-user-auth.service';

@Module({
  imports: [ProjectModule, ProjectAuthTokensModule],
  controllers: [ProjectUserAuthController, ProjectUserAdminController],
  providers: [ProjectUserAuthService, ProjectUserAdminService],
})
export class ProjectAuthModule {}
