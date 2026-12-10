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
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'

type DeleteCourseOfferingScheduleParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteCourseOfferingScheduleUseCase
 */
export class DeleteCourseOfferingScheduleParams {
  constructor({ id, actor }: DeleteCourseOfferingScheduleParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a course offering schedule
 */
@Injectable()
export class DeleteCourseOfferingScheduleUseCase implements PromiseUseCase<
  DeleteCourseOfferingScheduleParams,
  null
> {
  constructor(
    private readonly courseOfferingScheduleRepository: CourseOfferingScheduleRepository,
    private readonly getCourseByIdUseCase: GetCourseByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteCourseOfferingScheduleUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: DeleteCourseOfferingScheduleParams,
  ): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult =
        await this.courseOfferingScheduleRepository.getById(params.id)
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      const courseResult = await this.getCourseByIdUseCase.execute(
        existingResult.data!.courseOffering.courseId,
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
      'delegating deleting course offering schedule to CourseOfferingScheduleRepository',
      { params },
    )
    return this.courseOfferingScheduleRepository.deleteById(params.id)
  }
}
