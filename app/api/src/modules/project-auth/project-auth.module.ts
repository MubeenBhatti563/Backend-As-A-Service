import { Module } from '@nestjs/common';
import { EmailModule } from '../../infra/email/email.module';
import { ProjectModule } from '../project/project.module';
import { ProjectAuthTokensModule } from './project-auth-tokens.module';
import { ProjectUserAdminController } from './project-user-admin.controller';
import { ProjectUserAdminService } from './project-user-admin.service';
import { ProjectUserAuthController } from './project-user-auth.controller';
import { ProjectUserRecoveryController } from './project-user-recovery.controller';
import { ProjectUserAuthService } from './project-user-auth.service';

@Module({
  imports: [ProjectModule, ProjectAuthTokensModule, EmailModule],
  controllers: [
    ProjectUserAuthController,
    ProjectUserRecoveryController,
    ProjectUserAdminController,
  ],
  providers: [ProjectUserAuthService, ProjectUserAdminService],
})
export class ProjectAuthModule {}
