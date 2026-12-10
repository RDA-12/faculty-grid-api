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
import { LecturerType } from '../entities/lecturer.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'

type DeleteLecturerParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteLecturerUseCase
 */
export class DeleteLecturerParams {
  constructor({ id, actor }: DeleteLecturerParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a lecturer
 */
@Injectable()
export class DeleteLecturerUseCase implements PromiseUseCase<
  DeleteLecturerParams,
  null
> {
  constructor(
    private readonly lecturerRepository: LecturerRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteLecturerUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteLecturerParams): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.lecturerRepository.getById(params.id)
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      if (existingResult.data!.type === LecturerType.internal) {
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
    }

    this.logger.debug('delegating deleting lecturer to LecturerRepository', {
      params,
    })
    return this.lecturerRepository.deleteById(params.id)
  }
}
