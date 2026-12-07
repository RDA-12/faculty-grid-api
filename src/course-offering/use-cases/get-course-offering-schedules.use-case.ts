import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { CourseOfferingSchedule } from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetCourseOfferingSchedulesParams extends Pagination {
  constructor({
    page,
    pageSize,
    courseOfferingId,
    termId,
    lecturerId,
    roomId,
    dateFrom,
    dateTo,
    search,
  }: Partial<GetCourseOfferingSchedulesParams>) {
    super({ page, pageSize })
    this.courseOfferingId = courseOfferingId
    this.termId = termId
    this.lecturerId = lecturerId
    this.roomId = roomId
    this.dateFrom = dateFrom
    this.dateTo = dateTo
    this.search = search
  }

  readonly courseOfferingId?: string
  readonly termId?: string
  readonly lecturerId?: string
  readonly roomId?: string
  readonly dateFrom?: string
  readonly dateTo?: string
  readonly search?: string
}

/**
 * Use case to get course offering schedules
 */
@Injectable()
export class GetCourseOfferingSchedulesUseCase implements PromiseUseCase<
  GetCourseOfferingSchedulesParams,
  PaginatedResult<CourseOfferingSchedule>
> {
  constructor(
    private readonly courseOfferingScheduleRepository: CourseOfferingScheduleRepository,
  ) {
    this.logger = new Logger('GetCourseOfferingSchedulesUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetCourseOfferingSchedulesParams,
  ): Promise<AppResult<PaginatedResult<CourseOfferingSchedule>>> {
    this.logger.debug(
      'delegating get course offering schedules to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.getAll(params)
  }
}
