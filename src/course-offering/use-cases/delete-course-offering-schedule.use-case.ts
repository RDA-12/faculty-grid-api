import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'

/**
 * Use case to delete a course offering schedule
 */
@Injectable()
export class DeleteCourseOfferingScheduleUseCase implements PromiseUseCase<
  string,
  null
> {
  constructor(
    private readonly courseOfferingScheduleRepository: CourseOfferingScheduleRepository,
  ) {
    this.logger = new Logger('DeleteCourseOfferingScheduleUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug(
      'delegating deleting course offering schedule to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.deleteById(params)
  }
}
