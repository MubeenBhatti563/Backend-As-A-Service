import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import {
  ProjectUserEmailTokenDto,
  ProjectUserPasswordResetDto,
} from './dto/project-user-auth.dto';
import { ProjectUserAuthService } from './project-user-auth.service';

@Controller('client/:projectId/auth-recovery')
@Public()
export class ProjectUserRecoveryController {
  constructor(private readonly auth: ProjectUserAuthService) {}

  @Post('verify-email')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  verifyEmail(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: ProjectUserEmailTokenDto,
  ) {
    return this.auth.verifyEmail(projectId, dto.token);
  }

  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: ProjectUserPasswordResetDto,
  ) {
    return this.auth.resetPassword(projectId, dto.token, dto.password);
  }
}
