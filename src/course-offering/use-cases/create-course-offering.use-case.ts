import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import { validateCourseOfferingReferences } from './course-offering-validation.helper.js'

/**
 * Params for CreateCourseOfferingUseCase
 */
export class CreateCourseOfferingParams {
  constructor({
    termId,
    courseId,
    name,
    createdBy,
    actor,
  }: Required<CreateCourseOfferingParams>) {
    this.termId = termId
    this.courseId = courseId
    this.name = name
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly termId: string
  readonly courseId: string
  readonly name: string
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to create a new course offering
 */
@Injectable()
export class CreateCourseOfferingUseCase implements PromiseUseCase<
  CreateCourseOfferingParams,
  CourseOffering
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
    private readonly getTermByIdUseCase: GetTermByIdUseCase,
    private readonly getCourseByIdUseCase: GetCourseByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateCourseOfferingUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: CreateCourseOfferingParams,
  ): Promise<AppResult<CourseOffering>> {
    this.logger.debug('validating course offering references', { params })
    const validation = await validateCourseOfferingReferences(
      params,
      this.getTermByIdUseCase,
      this.getCourseByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    const scopeResult = await this.checkScopeAccessUseCase.execute(
      new CheckScopeAccessParams({
        actor: params.actor,
        programId: validation.data!.programId,
      }),
    )
    if (scopeResult.exception) {
      return AppResult.failed(scopeResult.exception)
    }

    this.logger.debug(
      'delegating save new course offering to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.save(params)
  }
}
