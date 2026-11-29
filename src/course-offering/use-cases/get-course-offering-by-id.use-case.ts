import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'

/**
 * Use case to get a single course offering by ID
 */
@Injectable()
export class GetCourseOfferingByIdUseCase implements PromiseUseCase<
  string,
  CourseOffering
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
  ) {
    this.logger = new Logger('GetCourseOfferingByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<CourseOffering>> {
    this.logger.debug(
      'delegating get course offering by id to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.getById(params)
  }
}
