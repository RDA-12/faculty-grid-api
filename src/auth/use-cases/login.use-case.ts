import { Injectable, Logger } from '@nestjs/common'
import { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { CredentialRepository } from '../repositories/credential.repository.js'
import {
  InvalidCredentialException,
  NotFoundException,
} from '../../common/app-exception.js'
import type { UserToken } from '../entities/user-credential.entity.js'
import { AppPasswordHasher } from '../utils/app-password-hasher.util.js'
import { JWT } from '../utils/jwt.util.js'

type LoginParamsConstructor = {
  email: string
  password: string
}

/**
 * Params for LoginUseCase
 */
export class LoginParams {
  readonly email: string
  readonly password: string

  constructor({ email, password }: LoginParamsConstructor) {
    this.email = email
    this.password = password
  }
}

/**
 * Use case to logging in user with their email & password
 */
@Injectable()
export class LoginUseCase implements PromiseUseCase<LoginParams, UserToken> {
  constructor(
    private readonly passwordHasher: AppPasswordHasher,
    private readonly credentialRepository: CredentialRepository,
    private readonly jwt: JWT,
  ) {
    this.logger = new Logger('LoginUseCase')
  }

  private readonly logger: Logger

  async execute(params: LoginParams): Promise<AppResult<UserToken>> {
    this.logger.debug('delegate get user credential to CredentialRepository', {
      email: params.email,
    })
    const credentialResult = await this.credentialRepository.getByEmail(
      params.email,
    )
    if (credentialResult.exception) {
      this.logger.debug('CredentialRepository failed', {
        error: credentialResult.exception,
      })
      if (credentialResult.exception instanceof NotFoundException) {
        return AppResult.failed(new InvalidCredentialException())
      }
      return AppResult.failed(credentialResult.exception)
    }
    const credential = credentialResult.data!
    this.logger.debug('credential obtained', { credential })

    this.logger.debug('delegate verify provided password to AppPasswordHasher')
    const hashResult = await this.passwordHasher.verify(
      params.password,
      credential.hashedPassword,
    )
    if (hashResult.exception) {
      this.logger.debug('AppPasswordHasher failed', {
        error: hashResult.exception,
      })
      return AppResult.failed(hashResult.exception)
    }
    const verfied = hashResult.data
    if (!verfied) {
      this.logger.debug('provided password is wrong')
      return AppResult.failed(new InvalidCredentialException())
    }
    this.logger.debug('password is verified')

    this.logger.debug('delegate token generation to JWT')
    const issueResult = await this.jwt.issue(credential.userId)
    if (issueResult.exception) {
      this.logger.debug('token generation failed', {
        error: issueResult.exception,
      })
      return AppResult.failed(issueResult.exception)
    }
    this.logger.debug('token generation success', { data: issueResult.data })
    return issueResult
  }
}
