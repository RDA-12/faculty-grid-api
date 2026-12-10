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
import { CourseOfferingPolicy } from '../policies/course-offering.policy.js'
import {
  CreateCourseOfferingParams,
  CreateCourseOfferingUseCase,
} from '../use-cases/create-course-offering.use-case.js'
import {
  GetCourseOfferingsParams,
  GetCourseOfferingsUseCase,
} from '../use-cases/get-course-offerings.use-case.js'
import { GetCourseOfferingByIdUseCase } from '../use-cases/get-course-offering-by-id.use-case.js'
import {
  UpdateCourseOfferingParams,
  UpdateCourseOfferingUseCase,
} from '../use-cases/update-course-offering.use-case.js'
import {
  DeleteCourseOfferingParams,
  DeleteCourseOfferingUseCase,
} from '../use-cases/delete-course-offering.use-case.js'
import {
  CourseOfferingOut,
  CourseOfferingsQuery,
  CreateCourseOfferingDTO,
  UpdateCourseOfferingDTO,
} from './course-offering.dto.js'

@ApiTags('Course Offerings')
@Controller('course-offerings')
export class CourseOfferingController {
  constructor(
    private readonly createCourseOfferingUseCase: CreateCourseOfferingUseCase,
    private readonly getCourseOfferingsUseCase: GetCourseOfferingsUseCase,
    private readonly getCourseOfferingByIdUseCase: GetCourseOfferingByIdUseCase,
    private readonly updateCourseOfferingUseCase: UpdateCourseOfferingUseCase,
    private readonly deleteCourseOfferingUseCase: DeleteCourseOfferingUseCase,
  ) {
    this.logger = new Logger('CourseOfferingController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Course offering created successfully',
    model: CourseOfferingOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Term or course cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description:
      'Course offering name already exists for this course and term, or term is archived',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CourseOfferingPolicy, 'create')
  @Post()
  async createCourseOffering(
    @CurrentUser() user: AuthzUser,
    @Body() body: CreateCourseOfferingDTO,
  ): Promise<AppResult<CourseOfferingOut>> {
    this.logger.debug(
      'delegating create new course offering to CreateCourseOfferingUseCase',
      { body },
    )
    const result = await this.createCourseOfferingUseCase.execute(
      new CreateCourseOfferingParams({
        termId: body.termId,
        courseId: body.courseId,
        name: body.name,
        createdBy: user.id,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('create course offering failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering created', { data: result.data })
    return AppResult.success(CourseOfferingOut.fromCourseOffering(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offerings obtained successfully',
    model: CourseOfferingOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getCourseOfferings(
    @CurrentUser() _user: User,
    @Query() query?: CourseOfferingsQuery,
  ): Promise<AppResult<PaginatedResult<CourseOfferingOut>>> {
    this.logger.debug(
      'delegating get course offerings to GetCourseOfferingsUseCase',
      { query },
    )
    const result = await this.getCourseOfferingsUseCase.execute(
      new GetCourseOfferingsParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get course offerings', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offerings obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => CourseOfferingOut.fromCourseOffering(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offering obtained successfully',
    model: CourseOfferingOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Course offering cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getCourseOfferingById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<CourseOfferingOut>> {
    this.logger.debug(
      'delegating get course offering by id to GetCourseOfferingByIdUseCase',
      { id },
    )
    const result = await this.getCourseOfferingByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get course offering by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering obtained', { data: result.data })
    return AppResult.success(CourseOfferingOut.fromCourseOffering(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offering updated successfully',
    model: CourseOfferingOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Course offering, term, or course cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description:
      'Course offering name already exists for this course and term, or term is archived',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CourseOfferingPolicy, 'update')
  @Put(':id')
  async updateCourseOffering(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
    @Body() body: UpdateCourseOfferingDTO,
  ): Promise<AppResult<CourseOfferingOut>> {
    this.logger.debug(
      'delegating update course offering to UpdateCourseOfferingUseCase',
      { id, body },
    )
    const result = await this.updateCourseOfferingUseCase.execute(
      new UpdateCourseOfferingParams({
        id,
        termId: body.termId,
        courseId: body.courseId,
        name: body.name,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('update course offering failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering updated', { data: result.data })
    return AppResult.success(CourseOfferingOut.fromCourseOffering(result.data!))
  }

  @ApiNoContentResponse({
    description: 'Course offering successfully deleted',
  })
  @RequiredPermisson(CourseOfferingPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteCourseOffering(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
  ) {
    this.logger.debug(
      'delegating delete course offering to DeleteCourseOfferingUseCase',
      { id },
    )
    const result = await this.deleteCourseOfferingUseCase.execute(
      new DeleteCourseOfferingParams({ id, actor: user }),
    )
    if (result.exception) {
      this.logger.debug('failed to delete course offering', {
        error: result.exception,
      })
      return result
    }
    this.logger.debug('course offering deleted')
  }
}
