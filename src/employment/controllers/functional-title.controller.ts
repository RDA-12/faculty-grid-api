import { CurrentUser } from '@nestjs/authentication'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common'
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger'
import { User } from '../../user/entities/user.entity.js'
import { RequiredPermisson } from '../../authz/decorators/required-permission.decorator.js'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import {
  ApiFailedResponse,
  ApiInvalidRequestResponse,
  ApiSuccessResponse,
} from '../../common/app-response.js'
import { AppResult } from '../../common/app-result.js'
import { PaginatedResult } from '../../common/pagination.js'
import { FunctionalTitlePolicy } from '../policies/functional-title.policy.js'
import {
  CreateFunctionalTitleParams,
  CreateFunctionalTitleUseCase,
} from '../use-cases/create-functional-title.use-case.js'
import {
  GetFunctionalTitlesParams,
  GetFunctionalTitlesUseCase,
} from '../use-cases/get-functional-titles.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../use-cases/get-functional-title-by-id.use-case.js'
import {
  UpdateFunctionalTitleParams,
  UpdateFunctionalTitleUseCase,
} from '../use-cases/update-functional-title.use-case.js'
import { DeleteFunctionalTitleUseCase } from '../use-cases/delete-functional-title.use-case.js'
import {
  CreateFunctionalTitleDTO,
  FunctionalTitleOut,
  FunctionalTitlesQuery,
  UpdateFunctionalTitleDTO,
} from './functional-title.dto.js'

@ApiTags('Functional Titles')
@Controller('functional-titles')
export class FunctionalTitleController {
  constructor(
    private readonly createFunctionalTitleUseCase: CreateFunctionalTitleUseCase,
    private readonly getFunctionalTitlesUseCase: GetFunctionalTitlesUseCase,
    private readonly getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
    private readonly updateFunctionalTitleUseCase: UpdateFunctionalTitleUseCase,
    private readonly deleteFunctionalTitleUseCase: DeleteFunctionalTitleUseCase,
  ) {
    this.logger = new Logger('FunctionalTitleController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Functional title created successfully',
    model: FunctionalTitleOut,
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Functional title with the same name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(FunctionalTitlePolicy, 'create')
  @Post()
  async createFunctionalTitle(
    @CurrentUser() user: User,
    @Body() body: CreateFunctionalTitleDTO,
  ): Promise<AppResult<FunctionalTitleOut>> {
    this.logger.debug(
      'delegating create new functional title to CreateFunctionalTitleUseCase',
      { body },
    )
    const result = await this.createFunctionalTitleUseCase.execute(
      new CreateFunctionalTitleParams({
        name: body.name,
        createdBy: user.id,
      }),
    )
    if (result.exception) {
      this.logger.debug('create functional title failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('functional title created', { data: result.data })
    return AppResult.success(
      FunctionalTitleOut.fromFunctionalTitle(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Functional titles obtained successfully',
    model: FunctionalTitleOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getFunctionalTitles(
    @CurrentUser() _user: User,
    @Query() query?: FunctionalTitlesQuery,
  ): Promise<AppResult<PaginatedResult<FunctionalTitleOut>>> {
    this.logger.debug(
      'delegating get functional titles to GetFunctionalTitlesUseCase',
      { query },
    )
    const result = await this.getFunctionalTitlesUseCase.execute(
      new GetFunctionalTitlesParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get functional titles', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('functional titles obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => FunctionalTitleOut.fromFunctionalTitle(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Functional title obtained successfully',
    model: FunctionalTitleOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Functional title cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getFunctionalTitleById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<FunctionalTitleOut>> {
    this.logger.debug(
      'delegating get functional title by id to GetFunctionalTitleByIdUseCase',
      { id },
    )
    const result = await this.getFunctionalTitleByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get functional title by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('functional title obtained', { data: result.data })
    return AppResult.success(
      FunctionalTitleOut.fromFunctionalTitle(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Functional title updated successfully',
    model: FunctionalTitleOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Functional title cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Functional title with the same name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(FunctionalTitlePolicy, 'update')
  @Put(':id')
  async updateFunctionalTitle(
    @CurrentUser() _user: User,
    @Param('id') id: string,
    @Body() body: UpdateFunctionalTitleDTO,
  ): Promise<AppResult<FunctionalTitleOut>> {
    this.logger.debug(
      'delegating update functional title to UpdateFunctionalTitleUseCase',
      { id, body },
    )
    const result = await this.updateFunctionalTitleUseCase.execute(
      new UpdateFunctionalTitleParams({
        id,
        name: body.name,
      }),
    )
    if (result.exception) {
      this.logger.debug('update functional title failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('functional title updated', { data: result.data })
    return AppResult.success(
      FunctionalTitleOut.fromFunctionalTitle(result.data!),
    )
  }

  @ApiNoContentResponse({
    description: 'Functional title successfully deleted',
  })
  @RequiredPermisson(FunctionalTitlePolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteFunctionalTitle(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ) {
    this.logger.debug(
      'delegating delete functional title to DeleteFunctionalTitleUseCase',
      { id },
    )
    const result = await this.deleteFunctionalTitleUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to delete functional title', {
        error: result.exception,
      })
      return result
    }
    this.logger.debug('functional title deleted')
  }
}
