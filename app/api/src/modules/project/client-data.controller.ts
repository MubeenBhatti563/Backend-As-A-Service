import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { ApiKeyContext } from './api-key-context';
import { Public } from '../auth/decorators/public.decorator';
import { ClientDataService } from './client-data.service';
import {
  ClientDataDeleteQueryDto,
  ClientDataInsertDto,
  ClientDataQueryDto,
  ClientDataUpdateDto,
} from './dto/client-data.dto';
import { ApiKeyGuard } from './guards/api-key.guard';

function getApiKeyContext(request: FastifyRequest): ApiKeyContext {
  if (!request.apiKeyContext) {
    throw new UnauthorizedException('API key context is missing');
  }
  return request.apiKeyContext;
}

@Controller('client/:projectId/data')
@Public()
@UseGuards(ApiKeyGuard)
export class ClientDataController {
  constructor(private readonly clientData: ClientDataService) {}

  @Get(':tableName')
  list(
    @Param('tableName') tableName: string,
    @Query() query: ClientDataQueryDto,
    @Req() request: FastifyRequest,
  ) {
    return this.clientData.list(getApiKeyContext(request), tableName, query);
  }

  @Post(':tableName')
  insert(
    @Param('tableName') tableName: string,
    @Body() values: ClientDataInsertDto,
    @Req() request: FastifyRequest,
  ) {
    return this.clientData.insert(getApiKeyContext(request), tableName, values);
  }

  @Patch(':tableName')
  update(
    @Param('tableName') tableName: string,
    @Body() body: ClientDataUpdateDto,
    @Req() request: FastifyRequest,
  ) {
    return this.clientData.update(getApiKeyContext(request), tableName, body);
  }

  @Delete(':tableName')
  delete(
    @Param('tableName') tableName: string,
    @Query() query: ClientDataDeleteQueryDto,
    @Req() request: FastifyRequest,
  ) {
    return this.clientData.delete(
      getApiKeyContext(request),
      tableName,
      query.filters,
    );
  }
}
