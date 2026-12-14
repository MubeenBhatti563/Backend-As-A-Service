import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ProjectUserAdminListQueryDto } from './dto/project-user-admin.dto';
import { ProjectUserAdminService } from './project-user-admin.service';

@Controller('project/:projectId/auth/users')
export class ProjectUserAdminController {
  constructor(private readonly users: ProjectUserAdminService) {}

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
}
