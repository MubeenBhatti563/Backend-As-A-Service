import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';
import { Public } from '../auth/decorators/public.decorator';
import { ApiKeyGuard } from '../project/guards/api-key.guard';
import type { ApiKeyContext } from '../project/api-key-context';
import {
  ProjectUserLogoutDto,
  ProjectUserEmailDto,
  ProjectUserRefreshDto,
  ProjectUserSigninDto,
  ProjectUserSignupDto,
} from './dto/project-user-auth.dto';
import { ProjectUserAuthService } from './project-user-auth.service';

function getContext(request: FastifyRequest): ApiKeyContext {
  if (!request.apiKeyContext) {
    throw new UnauthorizedException('Project API key context is missing');
  }
  return request.apiKeyContext;
}

@Controller('client/:projectId/auth')
@Public()
@UseGuards(ApiKeyGuard)
export class ProjectUserAuthController {
  constructor(private readonly auth: ProjectUserAuthService) {}

  @Post('signup')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  signup(@Req() request: FastifyRequest, @Body() dto: ProjectUserSignupDto) {
    return this.auth.signup(getContext(request), dto);
  }

  @Post('signin')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  signin(@Req() request: FastifyRequest, @Body() dto: ProjectUserSigninDto) {
    return this.auth.signin(getContext(request), dto);
  }

  @Post('refresh')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  refresh(@Req() request: FastifyRequest, @Body() dto: ProjectUserRefreshDto) {
    return this.auth.refresh(getContext(request), dto.refreshToken);
  }

  @Post('logout')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  logout(@Req() request: FastifyRequest, @Body() dto: ProjectUserLogoutDto) {
    return this.auth.logout(getContext(request), dto.refreshToken);
  }

  @Post('resend-verification')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resendVerification(
    @Req() request: FastifyRequest,
    @Body() dto: ProjectUserEmailDto,
  ) {
    return this.auth.resendVerification(getContext(request), dto.email);
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  requestPasswordReset(
    @Req() request: FastifyRequest,
    @Body() dto: ProjectUserEmailDto,
  ) {
    return this.auth.requestPasswordReset(getContext(request), dto.email);
  }

  @Get('user')
  getCurrentUser(@Req() request: FastifyRequest) {
    return this.auth.getCurrentUser(getContext(request));
  }
}
