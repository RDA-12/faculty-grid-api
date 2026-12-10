import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import { NotFoundException } from '../../common/app-exception.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'

type DeleteCourseOfferingParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteCourseOfferingUseCase
 */
export class DeleteCourseOfferingParams {
  constructor({ id, actor }: DeleteCourseOfferingParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a course offering
 */
@Injectable()
export class DeleteCourseOfferingUseCase implements PromiseUseCase<
  DeleteCourseOfferingParams,
  null
> {
  constructor(
    private readonly courseOfferingRepository: CourseOfferingRepository,
    private readonly getCourseByIdUseCase: GetCourseByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteCourseOfferingUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteCourseOfferingParams): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.courseOfferingRepository.getById(
        params.id,
      )
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      const courseResult = await this.getCourseByIdUseCase.execute(
        existingResult.data!.course.id,
      )
      if (courseResult.exception) {
        return AppResult.failed(courseResult.exception)
      }

      const scopeResult = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: courseResult.data!.programId,
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug(
      'delegating deleting course offering to CourseOfferingRepository',
      { params },
    )
    return this.courseOfferingRepository.deleteById(params.id)
  }
}
