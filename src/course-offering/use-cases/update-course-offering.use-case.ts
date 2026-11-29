import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'
import { validateCourseOfferingReferences } from './course-offering-validation.helper.js'

/**
 * Params for UpdateCourseOfferingUseCase
 */
export class UpdateCourseOfferingParams {
  constructor({
    id,
    termId,
    courseId,
    roomId,
    name,
  }: Required<UpdateCourseOfferingParams>) {
    this.id = id
    this.termId = termId
    this.courseId = courseId
    this.roomId = roomId
    this.name = name
  }

  readonly id: string
  readonly termId: string
  readonly courseId: string
  readonly roomId: string
  readonly name: string
}

/**
 * Use case to update an existing course offering
 */
@Injectable()
export class UpdateCourseOfferingUseCase implements PromiseUseCase<
  UpdateCourseOfferingParams,
  CourseOffering
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
    private readonly getTermByIdUseCase: GetTermByIdUseCase,
    private readonly getCourseByIdUseCase: GetCourseByIdUseCase,
    private readonly getRoomByIdUseCase: GetRoomByIdUseCase,
  ) {
    this.logger = new Logger('UpdateCourseOfferingUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: UpdateCourseOfferingParams,
  ): Promise<AppResult<CourseOffering>> {
    this.logger.debug('validating course offering references', { params })
    const validation = await validateCourseOfferingReferences(
      params,
      this.getTermByIdUseCase,
      this.getCourseByIdUseCase,
      this.getRoomByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    this.logger.debug(
      'delegating update course offering to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.update(params)
  }
}
