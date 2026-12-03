import { Injectable, Logger } from '@nestjs/common'
import { AppResult } from '../../common/app-result.js'
import { UserToken } from '../entities/user-credential.entity.js'
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  JwtClaims,
  RefreshTokenError,
  TokenService,
} from '@nestjs/authentication'
import {
  InvalidRefreshTokenException,
  UnexpectedException,
} from '../../common/app-exception.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { GetUserByIdUseCase } from '../../user/use-cases/get-user-by-id.use-case.js'

/**
 * Manage encoding and decoding jwt token
 */
@Injectable()
export class JWT extends JwtBearerProvider<AuthzUser> {
  constructor(
    private readonly nestTokenService: TokenService,
    private readonly getUserByIdUseCase: GetUserByIdUseCase,
    registry: AuthenticationRegistry,
  ) {
    super()
    this.logger = new Logger('JWT')
    registry.registerProvider(this)
  }

  private readonly logger: Logger

  async refresh(refreshToken: string): Promise<AppResult<UserToken>> {
    try {
      this.logger.debug(
        'delegate refreshing access token to TokenService from nestjs',
        { refreshToken },
      )
      const newToken = await this.nestTokenService.refresh(refreshToken)
      this.logger.debug('access token refreshed', { newToken })
      return AppResult.success(new UserToken(newToken))
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        this.logger.error(`refresh token is invalid: ${error as Error}`, {
          error,
        })
        let detail: string
        switch (error.reason) {
          case 'expired':
            detail = 'Refresh token telah kedaluwarsa. Silakan masuk kembali.'
            break
          case 'reused':
            detail =
              'Refresh token sudah pernah digunakan. Silakan masuk kembali.'
            break
          default:
            detail = 'Refresh token tidak valid. Silakan masuk kembali.'
            break
        }
        return AppResult.failed(new InvalidRefreshTokenException(detail))
      }
      this.logger.error(`failed to refresh access token: ${error as Error}`, {
        error,
      })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async issue(userId: string): Promise<AppResult<UserToken>> {
    try {
      this.logger.debug('delegate issueing token to TokenService from nestjs', {
        userId,
      })
      const issuedToken = await this.nestTokenService.issue(userId, {
        method: 'password',
      })
      this.logger.debug('token issued successfully', { issuedToken })
      return AppResult.success(new UserToken(issuedToken))
    } catch (error) {
      this.logger.error(`failed to issue token: ${error as Error}`, { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async revokeAll(userId: string): Promise<AppResult<null>> {
    try {
      this.logger.debug(
        'delegate revoking all user refresh tokens to TokenService from nestjs',
        { userId },
      )
      await this.nestTokenService.revokeAll(userId)
      this.logger.debug('all user refresh tokens revoked', { userId })
      return AppResult.success(null)
    } catch (error) {
      this.logger.error(
        `failed to revoke user refresh tokens: ${error as Error}`,
        { error },
      )
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async validate(claims: JwtClaims): Promise<AuthzUser | null | undefined> {
    if (!claims.sub) {
      this.logger.debug('user id not found within jwt claims', { claims })
      return
    }
    this.logger.debug('delegating get user by id to GetUserByIdUseCase', {
      userId: claims.sub,
    })
    const result = await this.getUserByIdUseCase.execute(claims.sub)

    if (result.exception) {
      this.logger.debug('failed to get user by id', { error: result.exception })
      return null
    }

    this.logger.debug('user obtained', { user: result.data })
    return result.data!
  }
}
