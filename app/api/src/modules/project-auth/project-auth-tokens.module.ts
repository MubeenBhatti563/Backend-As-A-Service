import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ProjectUserTokenService } from './project-user-token.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [ProjectUserTokenService],
  exports: [ProjectUserTokenService],
})
export class ProjectAuthTokensModule {}
