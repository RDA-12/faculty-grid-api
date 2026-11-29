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
import { BuildingPolicy } from '../policies/building.policy.js'
import {
  CreateBuildingParams,
  CreateBuildingUseCase,
} from '../use-cases/create-building.use-case.js'
import {
  GetBuildingsParams,
  GetBuildingsUseCase,
} from '../use-cases/get-buildings.use-case.js'
import { GetBuildingByIdUseCase } from '../use-cases/get-building-by-id.use-case.js'
import {
  UpdateBuildingParams,
  UpdateBuildingUseCase,
} from '../use-cases/update-building.use-case.js'
import { DeleteBuildingUseCase } from '../use-cases/delete-building.use-case.js'
import {
  BuildingOut,
  BuildingsQuery,
  CreateBuildingDTO,
  UpdateBuildingDTO,
} from './building.dto.js'

@ApiTags('Buildings')
@Controller('buildings')
export class BuildingController {
  constructor(
    private readonly createBuildingUseCase: CreateBuildingUseCase,
    private readonly getBuildingsUseCase: GetBuildingsUseCase,
    private readonly getBuildingByIdUseCase: GetBuildingByIdUseCase,
    private readonly updateBuildingUseCase: UpdateBuildingUseCase,
    private readonly deleteBuildingUseCase: DeleteBuildingUseCase,
  ) {
    this.logger = new Logger('BuildingController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Building created successfully',
    model: BuildingOut,
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Building name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(BuildingPolicy, 'create')
  @Post()
  async createBuilding(
    @CurrentUser() user: User,
    @Body() body: CreateBuildingDTO,
  ): Promise<AppResult<BuildingOut>> {
    this.logger.debug(
      'delegating create new building to CreateBuildingUseCase',
      { body },
    )
    const result = await this.createBuildingUseCase.execute(
      new CreateBuildingParams({
        name: body.name,
        createdBy: user.id,
      }),
    )
    if (result.exception) {
      this.logger.debug('create building failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('building created', { data: result.data })
    return AppResult.success(BuildingOut.fromBuilding(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Buildings obtained successfully',
    model: BuildingOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getBuildings(
    @CurrentUser() _user: User,
    @Query() query?: BuildingsQuery,
  ): Promise<AppResult<PaginatedResult<BuildingOut>>> {
    this.logger.debug('delegating get buildings to GetBuildingsUseCase', {
      query,
    })
    const result = await this.getBuildingsUseCase.execute(
      new GetBuildingsParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get buildings', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('buildings obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => BuildingOut.fromBuilding(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Building obtained successfully',
    model: BuildingOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Building cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getBuildingById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<BuildingOut>> {
    this.logger.debug(
      'delegating get building by id to GetBuildingByIdUseCase',
      { id },
    )
    const result = await this.getBuildingByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get building by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('building obtained', { data: result.data })
    return AppResult.success(BuildingOut.fromBuilding(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Building updated successfully',
    model: BuildingOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Building cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Building name already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(BuildingPolicy, 'update')
  @Put(':id')
  async updateBuilding(
    @CurrentUser() _user: User,
    @Param('id') id: string,
    @Body() body: UpdateBuildingDTO,
  ): Promise<AppResult<BuildingOut>> {
    this.logger.debug('delegating update building to UpdateBuildingUseCase', {
      id,
      body,
    })
    const result = await this.updateBuildingUseCase.execute(
      new UpdateBuildingParams({
        id,
        name: body.name,
      }),
    )
    if (result.exception) {
      this.logger.debug('update building failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('building updated', { data: result.data })
    return AppResult.success(BuildingOut.fromBuilding(result.data!))
  }

  @ApiNoContentResponse({ description: 'Building successfully deleted' })
  @RequiredPermisson(BuildingPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteBuilding(@CurrentUser() _user: User, @Param('id') id: string) {
    this.logger.debug('delegating delete building to DeleteBuildingUseCase', {
      id,
    })
    const result = await this.deleteBuildingUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to delete building', {
        error: result.exception,
      })
      return result
    }
    this.logger.debug('building deleted')
  }
}
