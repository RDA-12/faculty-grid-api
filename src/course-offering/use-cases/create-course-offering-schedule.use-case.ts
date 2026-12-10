import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type { CourseOfferingSchedule } from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import { GetCourseOfferingByIdUseCase } from './get-course-offering-by-id.use-case.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import { validateCourseOfferingScheduleReferences } from './course-offering-schedule-validation.helper.js'

type CreateCourseOfferingScheduleParamsArgs = {
  courseOfferingId: string
  weekNumber: number
  date: string
  startTime: string
  endTime: string
  lecturerId: string
  roomId?: string | null
  createdBy: string
  actor: AuthzUser
}

/**
 * Params for CreateCourseOfferingScheduleUseCase
 */
export class CreateCourseOfferingScheduleParams {
  constructor({
    courseOfferingId,
    weekNumber,
    date,
    startTime,
    endTime,
    lecturerId,
    roomId = null,
    createdBy,
    actor,
  }: CreateCourseOfferingScheduleParamsArgs) {
    this.courseOfferingId = courseOfferingId
    this.weekNumber = weekNumber
    this.date = date
    this.startTime = startTime
    this.endTime = endTime
    this.lecturerId = lecturerId
    this.roomId = roomId ?? null
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly courseOfferingId: string
  readonly weekNumber: number
  readonly date: string
  readonly startTime: string
  readonly endTime: string
  readonly lecturerId: string
  readonly roomId: string | null
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to create a weekly schedule for a course offering
 */
@Injectable()
export class CreateCourseOfferingScheduleUseCase implements PromiseUseCase<
  CreateCourseOfferingScheduleParams,
  CourseOfferingSchedule
> {
  constructor(
    private readonly courseOfferingScheduleRepository: CourseOfferingScheduleRepository,
    private readonly getCourseOfferingByIdUseCase: GetCourseOfferingByIdUseCase,
    private readonly getTermByIdUseCase: GetTermByIdUseCase,
    private readonly getLecturerByIdUseCase: GetLecturerByIdUseCase,
    private readonly getRoomByIdUseCase: GetRoomByIdUseCase,
    private readonly getCourseByIdUseCase: GetCourseByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateCourseOfferingScheduleUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: CreateCourseOfferingScheduleParams,
  ): Promise<AppResult<CourseOfferingSchedule>> {
    this.logger.debug('validating course offering schedule references', {
      params,
    })
    const validation = await validateCourseOfferingScheduleReferences(
      params,
      this.getCourseOfferingByIdUseCase,
      this.getTermByIdUseCase,
      this.getLecturerByIdUseCase,
      this.getRoomByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    if (!params.actor.isA(Role.admin)) {
      const courseResult = await this.getCourseByIdUseCase.execute(
        validation.data!.course.id,
      )
      if (courseResult.exception) {
        return AppResult.failed(courseResult.exception)
      }

      const scopeResult = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: courseResult.data!.programId,
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug(
      'delegating save new course offering schedule to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.save(params)
  }
}
