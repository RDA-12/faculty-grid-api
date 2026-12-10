import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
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
 * Params for UpdateCourseOfferingUseCase
 */
export class UpdateCourseOfferingParams {
  constructor({
    id,
    termId,
    courseId,
    name,
    actor,
  }: Required<UpdateCourseOfferingParams>) {
    this.id = id
    this.termId = termId
    this.courseId = courseId
    this.name = name
    this.actor = actor
  }

  readonly id: string
  readonly termId: string
  readonly courseId: string
  readonly name: string
  readonly actor: AuthzUser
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
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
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
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    if (!params.actor.isA(Role.admin)) {
      const targetCourse = validation.data!
      const existingResult = await this.courseOfferingRepository.getById(
        params.id,
      )
      if (existingResult.exception) {
        return AppResult.failed(existingResult.exception)
      }

      let existingProgramId = targetCourse.programId
      if (existingResult.data!.course.id !== targetCourse.id) {
        const existingCourseResult = await this.getCourseByIdUseCase.execute(
          existingResult.data!.course.id,
        )
        if (existingCourseResult.exception) {
          return AppResult.failed(existingCourseResult.exception)
        }
        existingProgramId = existingCourseResult.data!.programId
      }

      const existingScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: existingProgramId,
        }),
      )
      if (existingScope.exception) {
        return AppResult.failed(existingScope.exception)
      }

      if (targetCourse.programId !== existingProgramId) {
        const targetScope = await this.checkScopeAccessUseCase.execute(
          new CheckScopeAccessParams({
            actor: params.actor,
            programId: targetCourse.programId,
          }),
        )
        if (targetScope.exception) {
          return AppResult.failed(targetScope.exception)
        }
      }
    }

    this.logger.debug(
      'delegating update course offering to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.update(params)
  }
}
