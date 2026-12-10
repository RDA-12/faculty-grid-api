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

type UpdateCourseOfferingScheduleParamsArgs = {
  id: string
  date: string
  startTime: string
  endTime: string
  lecturerId: string
  roomId?: string | null
  actor: AuthzUser
}

/**
 * Params for UpdateCourseOfferingScheduleUseCase
 */
export class UpdateCourseOfferingScheduleParams {
  constructor({
    id,
    date,
    startTime,
    endTime,
    lecturerId,
    roomId = null,
    actor,
  }: UpdateCourseOfferingScheduleParamsArgs) {
    this.id = id
    this.date = date
    this.startTime = startTime
    this.endTime = endTime
    this.lecturerId = lecturerId
    this.roomId = roomId ?? null
    this.actor = actor
  }

  readonly id: string
  readonly date: string
  readonly startTime: string
  readonly endTime: string
  readonly lecturerId: string
  readonly roomId: string | null
  readonly actor: AuthzUser
}

/**
 * Use case to update an existing course offering schedule
 */
@Injectable()
export class UpdateCourseOfferingScheduleUseCase implements PromiseUseCase<
  UpdateCourseOfferingScheduleParams,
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
    this.logger = new Logger('UpdateCourseOfferingScheduleUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: UpdateCourseOfferingScheduleParams,
  ): Promise<AppResult<CourseOfferingSchedule>> {
    this.logger.debug('fetching existing course offering schedule', {
      id: params.id,
    })
    const existingResult = await this.courseOfferingScheduleRepository.getById(
      params.id,
    )
    if (existingResult.exception) {
      return AppResult.failed(existingResult.exception)
    }

    if (!params.actor.isA(Role.admin)) {
      const courseResult = await this.getCourseByIdUseCase.execute(
        existingResult.data!.courseOffering.courseId,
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

    this.logger.debug('validating course offering schedule references', {
      params,
    })
    const validation = await validateCourseOfferingScheduleReferences(
      {
        courseOfferingId: existingResult.data!.courseOffering.id,
        date: params.date,
        lecturerId: params.lecturerId,
        roomId: params.roomId,
      },
      this.getCourseOfferingByIdUseCase,
      this.getTermByIdUseCase,
      this.getLecturerByIdUseCase,
      this.getRoomByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    this.logger.debug(
      'delegating update course offering schedule to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.update(params)
  }
}
