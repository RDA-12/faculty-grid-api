import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { UserRepository } from '../repositories/user.repository.js'

type UpdateMeParamsArgs = {
  id: string
  name: string
  email: string
}

/**
 * Params for UpdateMeUseCase
 */
export class UpdateMeParams {
  constructor({ id, name, email }: UpdateMeParamsArgs) {
    this.id = id
    this.name = name
    this.email = email
  }

  readonly id: string
  readonly name: string
  readonly email: string
}

/**
 * Use case for a user to update their own profile (name and email)
 */
@Injectable()
export class UpdateMeUseCase implements PromiseUseCase<
  UpdateMeParams,
  AuthzUser
> {
  constructor(private readonly userRepository: UserRepository) {
    this.logger = new Logger('UpdateMeUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateMeParams): Promise<AppResult<AuthzUser>> {
    this.logger.debug('delegating update current user to UserRepository', {
      params,
    })
    return this.userRepository.updateProfile(params)
  }
}
