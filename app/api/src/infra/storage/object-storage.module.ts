import { Global, Module } from '@nestjs/common';
import { S3ObjectStore } from './s3-object.store';

@Global()
@Module({
  providers: [S3ObjectStore],
  exports: [S3ObjectStore],
})
export class ObjectStorageModule {}
