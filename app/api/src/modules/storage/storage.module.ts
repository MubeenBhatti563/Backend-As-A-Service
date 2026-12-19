import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { ObjectStorageModule } from '../../infra/storage/object-storage.module';
import { ProjectModule } from '../project/project.module';
import { ProjectAuthTokensModule } from '../project-auth/project-auth-tokens.module';
import {
  ClientStorageController,
  PublicStorageController,
  StorageController,
} from './storage.controller';
import { StorageService } from './storage.service';

@Module({
  imports: [
    PrismaModule,
    ObjectStorageModule,
    ProjectModule,
    ProjectAuthTokensModule,
  ],
  controllers: [
    StorageController,
    ClientStorageController,
    PublicStorageController,
  ],
  providers: [StorageService],
})
export class StorageModule {}
