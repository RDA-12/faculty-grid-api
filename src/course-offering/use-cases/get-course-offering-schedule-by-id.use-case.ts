import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { CourseOfferingSchedule } from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'

/**
 * Use case to get a single course offering schedule by ID
 */
@Injectable()
export class GetCourseOfferingScheduleByIdUseCase implements PromiseUseCase<
  string,
  CourseOfferingSchedule
> {
  constructor(
    private readonly courseOfferingScheduleRepository: CourseOfferingScheduleRepository,
  ) {
    this.logger = new Logger('GetCourseOfferingScheduleByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<CourseOfferingSchedule>> {
    this.logger.debug(
      'delegating get course offering schedule by id to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.getById(params)
  }
}
