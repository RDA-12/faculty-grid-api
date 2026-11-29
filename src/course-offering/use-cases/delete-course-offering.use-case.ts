import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'

/**
 * Use case to delete a course offering
 */
@Injectable()
export class DeleteCourseOfferingUseCase implements PromiseUseCase<
  string,
  null
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
  ) {
    this.logger = new Logger('DeleteCourseOfferingUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug(
      'delegating deleting course offering to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.deleteById(params)
  }
}
