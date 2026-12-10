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
import { LecturerTitleRepository } from '../repositories/lecturer-title.repository.js'

type DeleteLecturerTitleParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteLecturerTitleUseCase
 */
export class DeleteLecturerTitleParams {
  constructor({ id, actor }: DeleteLecturerTitleParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a lecturer title assignment
 */
@Injectable()
export class DeleteLecturerTitleUseCase implements PromiseUseCase<
  DeleteLecturerTitleParams,
  null
> {
  constructor(
    private readonly lecturerTitleRepository: LecturerTitleRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteLecturerTitleUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteLecturerTitleParams): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.lecturerTitleRepository.getById(
        params.id,
      )
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      const scopeResult = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          facultyId: existingResult.data!.facultyId,
          programId: existingResult.data!.programId,
          allowProgramAdmin: false,
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug(
      'delegating deleting lecturer title to LecturerTitleRepository',
      { params },
    )
    return this.lecturerTitleRepository.deleteById(params.id)
  }
}
