import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetCourseOfferingsParams extends Pagination {
  constructor({
    page,
    pageSize,
    termId,
    courseId,
    roomId,
    search,
  }: Partial<GetCourseOfferingsParams>) {
    super({ page, pageSize })
    this.termId = termId
    this.courseId = courseId
    this.roomId = roomId
    this.search = search
  }

  readonly termId?: string
  readonly courseId?: string
  readonly roomId?: string
  readonly search?: string
}

/**
 * Use case to get course offerings
 */
@Injectable()
export class GetCourseOfferingsUseCase implements PromiseUseCase<
  GetCourseOfferingsParams,
  PaginatedResult<CourseOffering>
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
  ) {
    this.logger = new Logger('GetCourseOfferingsUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetCourseOfferingsParams,
  ): Promise<AppResult<PaginatedResult<CourseOffering>>> {
    this.logger.debug(
      'delegating get course offerings to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.getAll(params)
  }
}
