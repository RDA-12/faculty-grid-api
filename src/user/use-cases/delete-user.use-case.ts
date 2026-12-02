import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import { ConflictException } from '../../common/app-exception.js'
import { UserRepository } from '../repositories/user.repository.js'

type DeleteUserParamsArgs = {
  id: string
  actorId: string
}

/**
 * Params for DeleteUserUseCase
 */
export class DeleteUserParams {
  constructor({ id, actorId }: DeleteUserParamsArgs) {
    this.id = id
    this.actorId = actorId
  }

  readonly id: string
  readonly actorId: string
}

/**
 * Use case to soft-delete a user and revoke their sessions
 */
@Injectable()
export class DeleteUserUseCase implements PromiseUseCase<
  DeleteUserParams,
  null
> {
  constructor(private readonly userRepository: UserRepository) {
    this.logger = new Logger('DeleteUserUseCase')
  }

  private readonly logger: Logger

  async execute(params: DeleteUserParams): Promise<AppResult<null>> {
    if (params.id === params.actorId) {
      this.logger.debug('actor cannot delete own account', { params })
      return AppResult.failed(
        new ConflictException('Tidak dapat menghapus akun sendiri.'),
      )
    }
    this.logger.debug('delegating delete user to UserRepository', { params })
    return this.userRepository.deleteById(params.id)
  }
}
