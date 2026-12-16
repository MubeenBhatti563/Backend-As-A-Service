import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { GetUser } from '../auth/decorators/get-user.decorator';
import {
  ProjectUserAdminCreateDto,
  ProjectUserAdminListQueryDto,
  ProjectUserAdminPasswordDto,
  ProjectUserAdminUpdateDto,
  ProjectUserAuthEventQueryDto,
  ProjectUserAuthSettingsDto,
} from './dto/project-user-admin.dto';
import { ProjectUserAdminService } from './project-user-admin.service';

@Controller('project/:projectId/auth/users')
export class ProjectUserAdminController {
  constructor(private readonly users: ProjectUserAdminService) {}

  @Get('settings')
  getSettings(
    @Param('projectId') projectId: string,
    @GetUser('userId') ownerId: string,
  ) {
    return this.users.getSettings(projectId, ownerId);
  }

  @Patch('settings')
  updateSettings(
    @Param('projectId') projectId: string,
    @GetUser('userId') ownerId: string,
    @Body() input: ProjectUserAuthSettingsDto,
  ) {
    return this.users.updateSettings(projectId, ownerId, input);
  }

  @Get('events')
  getEvents(
    @Param('projectId') projectId: string,
    @GetUser('userId') ownerId: string,
    @Query() query: ProjectUserAuthEventQueryDto,
  ) {
    return this.users.getEvents(projectId, ownerId, query);
  }

  @Post()
  createUser(
    @Param('projectId') projectId: string,
    @GetUser('userId') ownerId: string,
    @Body() input: ProjectUserAdminCreateDto,
  ) {
    return this.users.createUser(projectId, ownerId, input);
  }

  @Get()
  listUsers(
    @Param('projectId') projectId: string,
    @GetUser('userId') ownerId: string,
    @Query() query: ProjectUserAdminListQueryDto,
  ) {
    return this.users.listUsers(projectId, ownerId, query);
  }

  @Get(':userId')
  getUser(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @GetUser('userId') ownerId: string,
  ) {
    return this.users.getUser(projectId, ownerId, userId);
  }

  @Patch(':userId')
  updateUser(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @GetUser('userId') ownerId: string,
    @Body() input: ProjectUserAdminUpdateDto,
  ) {
    return this.users.updateUser(projectId, ownerId, userId, input);
  }

  @Patch(':userId/password')
  resetPassword(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @GetUser('userId') ownerId: string,
    @Body() input: ProjectUserAdminPasswordDto,
  ) {
    return this.users.resetPassword(projectId, ownerId, userId, input.password);
  }

  @Delete(':userId')
  deleteUser(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @GetUser('userId') ownerId: string,
  ) {
    return this.users.deleteUser(projectId, ownerId, userId);
  }

  @Get(':userId/sessions')
  getSessions(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @GetUser('userId') ownerId: string,
  ) {
    return this.users.getSessions(projectId, ownerId, userId);
  }

  @Delete(':userId/sessions/:sessionId')
  revokeSession(
    @Param('projectId') projectId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string,
    @GetUser('userId') ownerId: string,
  ) {
    return this.users.revokeSession(projectId, ownerId, userId, sessionId);
  }
}
