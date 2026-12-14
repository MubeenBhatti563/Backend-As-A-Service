import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ProjectService } from './project.service';
import { ProjectController } from './project.controller';
import { ProjectSettingsService } from './project-settings.service';
import { ProjectSettingsController } from './project-settings.controller';
import { ClientDataController } from './client-data.controller';
import { ClientDataService } from './client-data.service';
import { DB_QUEUE } from '../../workers/db-workers/db.constants';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { RedisModule } from '../../infra/redis/redis.module';
import { ObjectStorageModule } from '../../infra/storage/object-storage.module';
import { UsageTelemetryService } from './usage-telemetry.service';
import { UsageTelemetryInterceptor } from './usage-telemetry.interceptor';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ProjectAuthTokensModule } from '../project-auth/project-auth-tokens.module';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    ObjectStorageModule,
    ProjectAuthTokensModule,
    BullModule.registerQueue({
      name: DB_QUEUE,
    }),
  ],
  providers: [
    ProjectService,
    ProjectSettingsService,
    ClientDataService,
    UsageTelemetryService,
    ApiKeyGuard,
    { provide: APP_INTERCEPTOR, useClass: UsageTelemetryInterceptor },
  ],
  controllers: [ProjectController, ProjectSettingsController, ClientDataController],
  exports: [ApiKeyGuard],
})
export class ProjectModule {}
