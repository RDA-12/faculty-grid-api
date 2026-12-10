import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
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
 * Params for UpdateCourseUseCase
 */
export class UpdateCourseParams {
  constructor({
    id,
    code,
    name,
    credits,
    semester,
    courseType,
    deliveryType,
    programId,
    actor,
  }: Required<UpdateCourseParams>) {
    this.id = id
    this.code = code
    this.name = name
    this.credits = credits
    this.semester = semester
    this.courseType = courseType
    this.deliveryType = deliveryType
    this.programId = programId
    this.actor = actor
  }

  readonly id: string
  readonly code: string
  readonly name: string
  readonly credits: number
  readonly semester: number
  readonly courseType: CourseType
  readonly deliveryType: CourseDeliveryType
  readonly programId: string
  readonly actor: AuthzUser
}

/**
 * Use case to update an existing course
 */
@Injectable()
export class UpdateCourseUseCase implements PromiseUseCase<
  UpdateCourseParams,
  Course
> {
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('UpdateCourseUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateCourseParams): Promise<AppResult<Course>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.courseRepository.getById(params.id)
      if (existingResult.exception) {
        return AppResult.failed(existingResult.exception)
      }

      const existingProgramId = existingResult.data!.programId
      const existingScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: existingProgramId,
        }),
      )
      if (existingScope.exception) {
        return AppResult.failed(existingScope.exception)
      }

      if (params.programId !== existingProgramId) {
        const targetScope = await this.checkScopeAccessUseCase.execute(
          new CheckScopeAccessParams({
            actor: params.actor,
            programId: params.programId,
          }),
        )
        if (targetScope.exception) {
          return AppResult.failed(targetScope.exception)
        }
      }
    }

    this.logger.debug('delegating update course to CourseRepository', {
      params,
    })
    return this.courseRepository.update(params)
  }
}
