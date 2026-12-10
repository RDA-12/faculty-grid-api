import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { UserRepository } from '../repositories/user.repository.js'

type DeleteUserParamsArgs = {
  id: string
  actor: AuthzUser
}

/**
 * Params for DeleteUserUseCase
 */
export class DeleteUserParams {
  constructor({ id, actor }: DeleteUserParamsArgs) {
    this.id = id
    this.actor = actor
  }

  readonly id: string
  readonly actor: AuthzUser
}

/**
 * Use case to soft-delete a user and revoke their sessions
 */
@Injectable()
export class DeleteUserUseCase implements PromiseUseCase<
  DeleteUserParams,
  null
> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly getProgramByIdUseCase: GetProgramByIdUseCase,
  ) {
    this.logger = new Logger('DeleteUserUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteUserParams): Promise<AppResult<null>> {
    if (params.id === params.actor.id) {
      this.logger.debug('actor cannot delete own account', { params })
      return AppResult.failed(
        new ConflictException('Tidak dapat menghapus akun sendiri.'),
      )
    }

    if (!params.actor.isA(Role.admin)) {
      const existingResult = await this.userRepository.getById(params.id)
      if (existingResult.exception) {
        if (existingResult.exception instanceof NotFoundException) {
          return AppResult.success(null)
        }
        return AppResult.failed(existingResult.exception)
      }

      const existingRoles = existingResult.data!.roles
      if (existingRoles.length === 0) {
        return AppResult.failed(new ForbiddenException())
      }

      for (const existingRole of existingRoles) {
        if (
          existingRole.role !== Role.adminProgram ||
          existingRole.programId === null
        ) {
          return AppResult.failed(new ForbiddenException())
        }
        const programResult = await this.getProgramByIdUseCase.execute(
          existingRole.programId,
        )
        if (programResult.exception) {
          return AppResult.failed(programResult.exception)
        }
        if (!params.actor.isAdminFaculty(programResult.data!.facultyId)) {
          return AppResult.failed(new ForbiddenException())
        }
      }
    }

    this.logger.debug('delegating delete user to UserRepository', { params })
    return this.userRepository.deleteById(params.id)
  }
}
