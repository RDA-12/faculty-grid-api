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
import { CourseRepository } from '../repositories/course.repository.js'

type DeleteCourseParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteCourseUseCase
 */
export class DeleteCourseParams {
  constructor({ id, actor }: DeleteCourseParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a course
 */
@Injectable()
export class DeleteCourseUseCase implements PromiseUseCase<
  DeleteCourseParams,
  null
> {
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteCourseUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteCourseParams): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.courseRepository.getById(params.id)
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      const scopeResult = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: existingResult.data!.programId,
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug('delegating deleting course to CourseRepository', {
      params,
    })
    return this.courseRepository.deleteById(params.id)
  }
}
