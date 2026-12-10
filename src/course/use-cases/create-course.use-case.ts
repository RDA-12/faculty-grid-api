import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type {
  Course,
  CourseDeliveryType,
  CourseType,
} from '../entities/course.entity.js'
import { CourseRepository } from '../repositories/course.repository.js'

/**
 * Params for CreateCourseUseCase
 */
export class CreateCourseParams {
  constructor({
    code,
    name,
    credits,
    semester,
    courseType,
    deliveryType,
    programId,
    createdBy,
    actor,
  }: Required<CreateCourseParams>) {
    this.code = code
    this.name = name
    this.credits = credits
    this.semester = semester
    this.courseType = courseType
    this.deliveryType = deliveryType
    this.programId = programId
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly code: string
  readonly name: string
  readonly credits: number
  readonly semester: number
  readonly courseType: CourseType
  readonly deliveryType: CourseDeliveryType
  readonly programId: string
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to create a new course
 */
@Injectable()
export class CreateCourseUseCase implements PromiseUseCase<
  CreateCourseParams,
  Course
> {
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateCourseUseCase')
  }

  private readonly logger: Logger

  async execute(params: CreateCourseParams): Promise<AppResult<Course>> {
    const scopeResult = await this.checkScopeAccessUseCase.execute(
      new CheckScopeAccessParams({
        actor: params.actor,
        programId: params.programId,
      }),
    )
    if (scopeResult.exception) {
      return AppResult.failed(scopeResult.exception)
    }

    this.logger.debug('delegating save new course to CourseRepository', {
      params,
    })
    return this.courseRepository.save(params)
  }
}
