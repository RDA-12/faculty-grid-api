import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { JWT } from '../utils/jwt.util.js'

/**
 * Use case to log out a user by revoking all of their refresh tokens
 */
@Injectable()
export class LogoutUseCase implements PromiseUseCase<string, null> {
  constructor(private readonly jwt: JWT) {
    this.logger = new Logger('LogoutUseCase')
  }

  private readonly logger: Logger

  execute(userId: string): Promise<AppResult<null>> {
    this.logger.debug('delegate revoking all user refresh tokens to JWT', {
      userId,
    })
    return this.jwt.revokeAll(userId)
  }
}
