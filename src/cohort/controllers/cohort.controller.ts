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
import { CohortPolicy } from '../policies/cohort.policy.js'
import {
  CreateCohortParams,
  CreateCohortUseCase,
} from '../use-cases/create-cohort.use-case.js'
import {
  GetCohortsParams,
  GetCohortsUseCase,
} from '../use-cases/get-cohorts.use-case.js'
import { GetCohortByIdUseCase } from '../use-cases/get-cohort-by-id.use-case.js'
import {
  UpdateCohortParams,
  UpdateCohortUseCase,
} from '../use-cases/update-cohort.use-case.js'
import { DeleteCohortUseCase } from '../use-cases/delete-cohort.use-case.js'
import {
  CohortOut,
  CohortsQuery,
  CreateCohortDTO,
  UpdateCohortDTO,
} from './cohort.dto.js'

@ApiTags('Cohorts')
@Controller('cohorts')
export class CohortController {
  constructor(
    private readonly createCohortUseCase: CreateCohortUseCase,
    private readonly getCohortsUseCase: GetCohortsUseCase,
    private readonly getCohortByIdUseCase: GetCohortByIdUseCase,
    private readonly updateCohortUseCase: UpdateCohortUseCase,
    private readonly deleteCohortUseCase: DeleteCohortUseCase,
  ) {
    this.logger = new Logger('CohortController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Cohort created successfully',
    model: CohortOut,
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Cohort with the same name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CohortPolicy, 'create')
  @Post()
  async createCohort(
    @CurrentUser() user: User,
    @Body() body: CreateCohortDTO,
  ): Promise<AppResult<CohortOut>> {
    this.logger.debug('delegating create new cohort to CreateCohortUseCase', {
      body,
    })
    const result = await this.createCohortUseCase.execute(
      new CreateCohortParams({
        name: body.name,
        entryYear: body.entryYear,
        status: body.status,
        createdBy: user.id,
      }),
    )
    if (result.exception) {
      this.logger.debug('create cohort failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('cohort created', { data: result.data })
    return AppResult.success(CohortOut.fromCohort(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Cohorts obtained successfully',
    model: CohortOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getCohorts(
    @CurrentUser() _user: User,
    @Query() query?: CohortsQuery,
  ): Promise<AppResult<PaginatedResult<CohortOut>>> {
    this.logger.debug('delegating get cohorts to GetCohortsUseCase', {
      query,
    })
    const result = await this.getCohortsUseCase.execute(
      new GetCohortsParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get cohorts', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('cohorts obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => CohortOut.fromCohort(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Cohort obtained successfully',
    model: CohortOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Cohort cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getCohortById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<CohortOut>> {
    this.logger.debug('delegating get cohort by id to GetCohortByIdUseCase', {
      id,
    })
    const result = await this.getCohortByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get cohort by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('cohort obtained', { data: result.data })
    return AppResult.success(CohortOut.fromCohort(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Cohort updated successfully',
    model: CohortOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Cohort cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Cohort with the same name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CohortPolicy, 'update')
  @Put(':id')
  async updateCohort(
    @CurrentUser() _user: User,
    @Param('id') id: string,
    @Body() body: UpdateCohortDTO,
  ): Promise<AppResult<CohortOut>> {
    this.logger.debug('delegating update cohort to UpdateCohortUseCase', {
      id,
      body,
    })
    const result = await this.updateCohortUseCase.execute(
      new UpdateCohortParams({
        id,
        name: body.name,
        entryYear: body.entryYear,
        status: body.status,
      }),
    )
    if (result.exception) {
      this.logger.debug('update cohort failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('cohort updated', { data: result.data })
    return AppResult.success(CohortOut.fromCohort(result.data!))
  }

  @ApiNoContentResponse({ description: 'Cohort successfully deleted' })
  @RequiredPermisson(CohortPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteCohort(@CurrentUser() _user: User, @Param('id') id: string) {
    this.logger.debug('delegating delete cohort to DeleteCohortUseCase', {
      id,
    })
    const result = await this.deleteCohortUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to delete cohort', { error: result.exception })
      return result
    }
    this.logger.debug('cohort deleted')
  }
}
