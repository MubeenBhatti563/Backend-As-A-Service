import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { ObjectStorageModule } from '../../infra/storage/object-storage.module';
import {
  PublicStorageController,
  StorageController,
} from './storage.controller';
import { StorageService } from './storage.service';

@Module({
  imports: [PrismaModule, ObjectStorageModule],
  controllers: [StorageController, PublicStorageController],
  providers: [StorageService],
})
export class StorageModule {}
