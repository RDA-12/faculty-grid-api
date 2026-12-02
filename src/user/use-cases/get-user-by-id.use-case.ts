import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { UserRepository } from '../repositories/user.repository.js'
import type { AppResult } from '../../common/app-result.js'

/**
 * Use case to get user by their Id
 */
@Injectable()
export class GetUserByIdUseCase implements PromiseUseCase<string, AuthzUser> {
  constructor(private readonly userRepository: UserRepository) {
    this.logger = new Logger('GetUserByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<AuthzUser>> {
    this.logger.debug('delegate get user by Id to UserRepository', { params })
    return this.userRepository.getById(params)
  }
}
