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
import { StaffRepository } from '../repositories/staff.repository.js'

type DeleteStaffParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteStaffUseCase
 */
export class DeleteStaffParams {
  constructor({ id, actor }: DeleteStaffParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to delete a staff
 */
@Injectable()
export class DeleteStaffUseCase implements PromiseUseCase<
  DeleteStaffParams,
  null
> {
  constructor(
    private readonly staffRepository: StaffRepository,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('DeleteStaffUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteStaffParams): Promise<AppResult<null>> {
    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.staffRepository.getById(params.id)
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
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug('delegating deleting staff to StaffRepository', {
      params,
    })
    return this.staffRepository.deleteById(params.id)
  }
}
