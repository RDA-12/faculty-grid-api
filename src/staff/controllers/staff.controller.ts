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
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { RequiredPermisson } from '../../authz/decorators/required-permission.decorator.js'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import {
  ApiFailedResponse,
  ApiInvalidRequestResponse,
  ApiSuccessResponse,
} from '../../common/app-response.js'
import { AppResult } from '../../common/app-result.js'
import { PaginatedResult } from '../../common/pagination.js'
import { StaffPolicy } from '../policies/staff.policy.js'
import {
  CreateStaffParams,
  CreateStaffUseCase,
} from '../use-cases/create-staff.use-case.js'
import {
  GetStaffParams,
  GetStaffUseCase,
} from '../use-cases/get-staff.use-case.js'
import { GetStaffByIdUseCase } from '../use-cases/get-staff-by-id.use-case.js'
import {
  UpdateStaffParams,
  UpdateStaffUseCase,
} from '../use-cases/update-staff.use-case.js'
import {
  DeleteStaffParams,
  DeleteStaffUseCase,
} from '../use-cases/delete-staff.use-case.js'
import {
  CreateStaffDTO,
  StaffOut,
  StaffQuery,
  UpdateStaffDTO,
} from './staff.dto.js'

@ApiTags('Staff')
@Controller('staff')
export class StaffController {
  constructor(
    private readonly createStaffUseCase: CreateStaffUseCase,
    private readonly getStaffUseCase: GetStaffUseCase,
    private readonly getStaffByIdUseCase: GetStaffByIdUseCase,
    private readonly updateStaffUseCase: UpdateStaffUseCase,
    private readonly deleteStaffUseCase: DeleteStaffUseCase,
  ) {
    this.logger = new Logger('StaffController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Staff created successfully',
    model: StaffOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Faculty, program, rank, or functional title cannot be found',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(StaffPolicy, 'create')
  @Post()
  async createStaff(
    @CurrentUser() user: AuthzUser,
    @Body() body: CreateStaffDTO,
  ): Promise<AppResult<StaffOut>> {
    this.logger.debug('delegating create new staff to CreateStaffUseCase', {
      body,
    })
    const result = await this.createStaffUseCase.execute(
      new CreateStaffParams({
        name: body.name,
        displayName: body.displayName,
        facultyId: body.facultyId ?? null,
        programId: body.programId ?? null,
        employmentStatus: body.employmentStatus,
        rankId: body.rankId ?? null,
        functionalTitleId: body.functionalTitleId ?? null,
        academicDegree: body.academicDegree,
        createdBy: user.id,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('create staff failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('staff created', { data: result.data })
    return AppResult.success(StaffOut.fromStaff(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Staff obtained successfully',
    model: StaffOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getStaff(
    @CurrentUser() _user: User,
    @Query() query?: StaffQuery,
  ): Promise<AppResult<PaginatedResult<StaffOut>>> {
    this.logger.debug('delegating get staff to GetStaffUseCase', {
      query,
    })
    const result = await this.getStaffUseCase.execute(
      new GetStaffParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get staff', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('staff obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => StaffOut.fromStaff(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Staff obtained successfully',
    model: StaffOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Staff cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getStaffById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<StaffOut>> {
    this.logger.debug('delegating get staff by id to GetStaffByIdUseCase', {
      id,
    })
    const result = await this.getStaffByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get staff by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('staff obtained', { data: result.data })
    return AppResult.success(StaffOut.fromStaff(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Staff updated successfully',
    model: StaffOut,
  })
  @ApiFailedResponse({
    status: 404,
    description:
      'Staff, faculty, program, rank, or functional title cannot be found',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(StaffPolicy, 'update')
  @Put(':id')
  async updateStaff(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
    @Body() body: UpdateStaffDTO,
  ): Promise<AppResult<StaffOut>> {
    this.logger.debug('delegating update staff to UpdateStaffUseCase', {
      id,
      body,
    })
    const result = await this.updateStaffUseCase.execute(
      new UpdateStaffParams({
        id,
        name: body.name,
        displayName: body.displayName,
        facultyId: body.facultyId ?? null,
        programId: body.programId ?? null,
        employmentStatus: body.employmentStatus,
        rankId: body.rankId ?? null,
        functionalTitleId: body.functionalTitleId ?? null,
        academicDegree: body.academicDegree,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('update staff failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('staff updated', { data: result.data })
    return AppResult.success(StaffOut.fromStaff(result.data!))
  }

  @ApiNoContentResponse({ description: 'Staff successfully deleted' })
  @RequiredPermisson(StaffPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteStaff(@CurrentUser() user: AuthzUser, @Param('id') id: string) {
    this.logger.debug('delegating delete staff to DeleteStaffUseCase', {
      id,
    })
    const result = await this.deleteStaffUseCase.execute(
      new DeleteStaffParams({ id, actor: user }),
    )
    if (result.exception) {
      this.logger.debug('failed to delete staff', {
        error: result.exception,
      })
      return result
    }
    this.logger.debug('staff deleted')
  }
}
