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
import { CourseOfferingSchedulePolicy } from '../policies/course-offering-schedule.policy.js'
import {
  CreateCourseOfferingScheduleParams,
  CreateCourseOfferingScheduleUseCase,
} from '../use-cases/create-course-offering-schedule.use-case.js'
import {
  GetCourseOfferingSchedulesParams,
  GetCourseOfferingSchedulesUseCase,
} from '../use-cases/get-course-offering-schedules.use-case.js'
import { GetCourseOfferingScheduleByIdUseCase } from '../use-cases/get-course-offering-schedule-by-id.use-case.js'
import {
  UpdateCourseOfferingScheduleParams,
  UpdateCourseOfferingScheduleUseCase,
} from '../use-cases/update-course-offering-schedule.use-case.js'
import {
  DeleteCourseOfferingScheduleParams,
  DeleteCourseOfferingScheduleUseCase,
} from '../use-cases/delete-course-offering-schedule.use-case.js'
import {
  CourseOfferingScheduleOut,
  CourseOfferingSchedulesQuery,
  CreateCourseOfferingScheduleDTO,
  UpdateCourseOfferingScheduleDTO,
} from './course-offering-schedule.dto.js'

@ApiTags('Course Offering Schedules')
@Controller('course-offering-schedules')
export class CourseOfferingScheduleController {
  constructor(
    private readonly createCourseOfferingScheduleUseCase: CreateCourseOfferingScheduleUseCase,
    private readonly getCourseOfferingSchedulesUseCase: GetCourseOfferingSchedulesUseCase,
    private readonly getCourseOfferingScheduleByIdUseCase: GetCourseOfferingScheduleByIdUseCase,
    private readonly updateCourseOfferingScheduleUseCase: UpdateCourseOfferingScheduleUseCase,
    private readonly deleteCourseOfferingScheduleUseCase: DeleteCourseOfferingScheduleUseCase,
  ) {
    this.logger = new Logger('CourseOfferingScheduleController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Course offering schedule created successfully',
    model: CourseOfferingScheduleOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Course offering, lecturer, or room cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description:
      'Week schedule already exists, term is archived, week date is out of order, or room/lecturer has a time conflict',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CourseOfferingSchedulePolicy, 'create')
  @Post()
  async createCourseOfferingSchedule(
    @CurrentUser() user: AuthzUser,
    @Body() body: CreateCourseOfferingScheduleDTO,
  ): Promise<AppResult<CourseOfferingScheduleOut>> {
    this.logger.debug(
      'delegating create new course offering schedule to CreateCourseOfferingScheduleUseCase',
      { body },
    )
    const result = await this.createCourseOfferingScheduleUseCase.execute(
      new CreateCourseOfferingScheduleParams({
        courseOfferingId: body.courseOfferingId,
        weekNumber: body.weekNumber,
        date: body.date,
        startTime: body.startTime,
        endTime: body.endTime,
        lecturerId: body.lecturerId,
        roomId: body.roomId ?? null,
        createdBy: user.id,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('create course offering schedule failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering schedule created', {
      data: result.data,
    })
    return AppResult.success(
      CourseOfferingScheduleOut.fromCourseOfferingSchedule(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offering schedules obtained successfully',
    model: CourseOfferingScheduleOut,
    isArray: true,
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid query parameters',
  })
  @Anyone()
  @Get()
  async getCourseOfferingSchedules(
    @CurrentUser() _user: User,
    @Query() query?: CourseOfferingSchedulesQuery,
  ): Promise<AppResult<PaginatedResult<CourseOfferingScheduleOut>>> {
    this.logger.debug(
      'delegating get course offering schedules to GetCourseOfferingSchedulesUseCase',
      { query },
    )
    const result = await this.getCourseOfferingSchedulesUseCase.execute(
      new GetCourseOfferingSchedulesParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get course offering schedules', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering schedules obtained', {
      data: result.data,
    })
    return AppResult.success(
      result.data!.mapData((it) =>
        CourseOfferingScheduleOut.fromCourseOfferingSchedule(it),
      ),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offering schedule obtained successfully',
    model: CourseOfferingScheduleOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Course offering schedule cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getCourseOfferingScheduleById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<CourseOfferingScheduleOut>> {
    this.logger.debug(
      'delegating get course offering schedule by id to GetCourseOfferingScheduleByIdUseCase',
      { id },
    )
    const result = await this.getCourseOfferingScheduleByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get course offering schedule by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering schedule obtained', {
      data: result.data,
    })
    return AppResult.success(
      CourseOfferingScheduleOut.fromCourseOfferingSchedule(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course offering schedule updated successfully',
    model: CourseOfferingScheduleOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Course offering schedule, lecturer, or room cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description:
      'Term is archived, week date is out of order, or room/lecturer has a time conflict',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(CourseOfferingSchedulePolicy, 'update')
  @Put(':id')
  async updateCourseOfferingSchedule(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
    @Body() body: UpdateCourseOfferingScheduleDTO,
  ): Promise<AppResult<CourseOfferingScheduleOut>> {
    this.logger.debug(
      'delegating update course offering schedule to UpdateCourseOfferingScheduleUseCase',
      { id, body },
    )
    const result = await this.updateCourseOfferingScheduleUseCase.execute(
      new UpdateCourseOfferingScheduleParams({
        id,
        date: body.date,
        startTime: body.startTime,
        endTime: body.endTime,
        lecturerId: body.lecturerId,
        roomId: body.roomId ?? null,
        actor: user,
      }),
    )
    if (result.exception) {
      this.logger.debug('update course offering schedule failed', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course offering schedule updated', {
      data: result.data,
    })
    return AppResult.success(
      CourseOfferingScheduleOut.fromCourseOfferingSchedule(result.data!),
    )
  }

  @ApiNoContentResponse({
    description: 'Course offering schedule successfully deleted',
  })
  @RequiredPermisson(CourseOfferingSchedulePolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteCourseOfferingSchedule(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
  ) {
    this.logger.debug(
      'delegating delete course offering schedule to DeleteCourseOfferingScheduleUseCase',
      { id },
    )
    const result = await this.deleteCourseOfferingScheduleUseCase.execute(
      new DeleteCourseOfferingScheduleParams({ id, actor: user }),
    )
    if (result.exception) {
      this.logger.debug('failed to delete course offering schedule', {
        error: result.exception,
      })
      return result
    }
    this.logger.debug('course offering schedule deleted')
  }
}
