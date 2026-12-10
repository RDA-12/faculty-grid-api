import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import { ForbiddenException } from '../../common/app-exception.js'
import type { AuthzUser } from '../entities/authz-user.js'
import { Role } from '../entities/role.entity.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'

type CheckScopeAccessParamsArgs = {
  actor: AuthzUser
  facultyId?: string | null
  programId?: string | null
  allowProgramAdmin?: boolean
}

/**
 * Params for CheckScopeAccessUseCase
 */
export class CheckScopeAccessParams {
  constructor({
    actor,
    facultyId = null,
    programId = null,
    allowProgramAdmin = true,
  }: CheckScopeAccessParamsArgs) {
    this.actor = actor
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
    this.allowProgramAdmin = allowProgramAdmin
  }

  readonly actor: AuthzUser
  readonly facultyId: string | null
  readonly programId: string | null
  readonly allowProgramAdmin: boolean
}

/**
 * Use case to verify whether an actor has access to a faculty- or program-scoped resource
 */
@Injectable()
export class CheckScopeAccessUseCase implements PromiseUseCase<
  CheckScopeAccessParams,
  null
> {
  constructor(private readonly getProgramByIdUseCase: GetProgramByIdUseCase) {
    this.logger = new Logger('CheckScopeAccessUseCase')
  }

  private readonly logger: Logger

  async execute(params: CheckScopeAccessParams): Promise<AppResult<null>> {
    if (params.actor.isA(Role.admin)) {
      return AppResult.success(null)
    }

    if (params.facultyId !== null && params.programId !== null) {
      this.logger.debug(
        'actor denied when both facultyId and programId are set',
        {
          actorId: params.actor.id,
          facultyId: params.facultyId,
          programId: params.programId,
        },
      )
      return AppResult.failed(new ForbiddenException())
    }

    if (params.facultyId !== null) {
      if (params.actor.isAdminFaculty(params.facultyId)) {
        return AppResult.success(null)
      }
      this.logger.debug('actor lacks faculty scope access', {
        actorId: params.actor.id,
        facultyId: params.facultyId,
      })
      return AppResult.failed(new ForbiddenException())
    }

    if (params.programId !== null) {
      const programResult = await this.getProgramByIdUseCase.execute(
        params.programId,
      )
      if (programResult.exception) {
        return AppResult.failed(programResult.exception)
      }

      const program = programResult.data!
      if (
        params.actor.isAdminFaculty(program.facultyId) ||
        (params.allowProgramAdmin && params.actor.isAdminProgram(program.id))
      ) {
        return AppResult.success(null)
      }

      this.logger.debug('actor lacks program scope access', {
        actorId: params.actor.id,
        programId: params.programId,
        facultyId: program.facultyId,
      })
      return AppResult.failed(new ForbiddenException())
    }

    this.logger.debug('actor denied on unscoped target', {
      actorId: params.actor.id,
    })
    return AppResult.failed(new ForbiddenException())
  }
}
