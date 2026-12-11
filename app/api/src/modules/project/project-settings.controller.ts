import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ProjectSettingsService } from './project-settings.service';
import {
  CreateProjectApiKeyDto,
  CreateProjectEnvVarDto,
  UpdateProjectEnvVarDto,
  UpdateProjectSettingsDto,
} from './dto/project-settings.dto';

@Controller('project')
export class ProjectSettingsController {
  constructor(private readonly settingsService: ProjectSettingsService) {}

  @Get(':id/settings')
  @HttpCode(HttpStatus.OK)
  getSettings(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.getSettings(projectId, userId);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  updateProject(
    @Param('id') projectId: string,
    @Body() dto: UpdateProjectSettingsDto,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.updateProject(projectId, userId, dto);
  }

  @Post(':id/api-keys')
  @HttpCode(HttpStatus.CREATED)
  createApiKey(
    @Param('id') projectId: string,
    @Body() dto: CreateProjectApiKeyDto,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.createApiKey(projectId, userId, dto);
  }

  @Post(':id/api-keys/regenerate')
  @HttpCode(HttpStatus.OK)
  regenerateApiKeys(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.regenerateApiKeys(projectId, userId);
  }

  @Delete(':id/api-keys/:keyId')
  @HttpCode(HttpStatus.OK)
  revokeApiKey(
    @Param('id') projectId: string,
    @Param('keyId') keyId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.revokeApiKey(projectId, userId, keyId);
  }

  @Post(':id/env-vars')
  @HttpCode(HttpStatus.CREATED)
  createEnvVar(
    @Param('id') projectId: string,
    @Body() dto: CreateProjectEnvVarDto,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.createEnvVar(projectId, userId, dto);
  }

  @Patch(':id/env-vars/:envId')
  @HttpCode(HttpStatus.OK)
  updateEnvVar(
    @Param('id') projectId: string,
    @Param('envId') envId: string,
    @Body() dto: UpdateProjectEnvVarDto,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.updateEnvVar(projectId, userId, envId, dto);
  }

  @Delete(':id/env-vars/:envId')
  @HttpCode(HttpStatus.OK)
  deleteEnvVar(
    @Param('id') projectId: string,
    @Param('envId') envId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.deleteEnvVar(projectId, userId, envId);
  }

  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  pauseProject(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.pauseProject(projectId, userId);
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  resumeProject(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.resumeProject(projectId, userId);
  }

  @Post(':id/reset-database')
  @HttpCode(HttpStatus.OK)
  resetProjectDatabase(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.resetProjectDatabase(projectId, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  deleteProject(
    @Param('id') projectId: string,
    @GetUser('userId') userId: string,
  ) {
    return this.settingsService.deleteProject(projectId, userId);
  }
}
