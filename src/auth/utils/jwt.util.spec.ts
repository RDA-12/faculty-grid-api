import {
  AuthenticationRegistry,
  IssuedTokens,
  RefreshTokenError,
  TokenService,
} from '@nestjs/authentication'
import { JWT } from './jwt.util.js'
import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { UserToken } from '../entities/user-credential.entity.js'
import {
  AppException,
  InvalidRefreshTokenException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { GetUserByIdUseCase } from '../../user/use-cases/get-user-by-id.use-case.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'

describe('JWT', () => {
  const issuedToken: IssuedTokens = {
    accessToken: 'accessToken',
    refreshToken: 'refreshToken',
    expiresIn: 10,
  }
  const userToken = new UserToken(issuedToken)
  const user = new AuthzUser({
    id: 'id',
    name: 'name',
    email: 'email',
    roles: [new UserRole({ role: Role.admin })],
  })
  let nestTokenService: {
    issue: ReturnType<typeof vi.fn>
    refresh: ReturnType<typeof vi.fn>
    revokeAll: ReturnType<typeof vi.fn>
  }
  let getUserByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let jwt: JWT

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: TokenService,
          useValue: {
            issue: vi.fn().mockResolvedValue(issuedToken),
            refresh: vi.fn().mockResolvedValue(issuedToken),
            revokeAll: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: GetUserByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(user)),
          },
        },
        {
          provide: AuthenticationRegistry,
          useValue: {
            registerProvider: vi.fn(),
          },
        },
        JWT,
      ],
    }).compile()

    nestTokenService = moduleRef.get(TokenService)
    getUserByIdUseCase = moduleRef.get(GetUserByIdUseCase)
    jwt = moduleRef.get(JWT)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('issue', () => {
    it('should returns success with correct token when TokenService.issue success', async () => {
      const result = await jwt.issue('userId')

      expect(result).toStrictEqual(AppResult.success(userToken))
      expect(nestTokenService.issue).toHaveBeenCalledExactlyOnceWith('userId', {
        method: 'password',
      })
    })

    it('should returns failedwhen TokenService.issue failed', async () => {
      vi.spyOn(nestTokenService, 'issue').mockRejectedValueOnce(
        new Error('error'),
      )
      const result = await jwt.issue('userId')

      expect(result).toStrictEqual(
        AppResult.failed(new UnexpectedException('Error: error')),
      )
    })
  })

  describe('verify', () => {
    it('should calls GetUserByIdUseCase once', async () => {
      await jwt.validate({ sub: user.id })

      expect(getUserByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        user.id,
      )
    })

    it('should returns correct user when GetUserByIdUseCase success', async () => {
      const result = await jwt.validate({ sub: user.id })

      expect(result).toStrictEqual(user)
    })

    it('should returns null when GetUserByIdUseCase failed', async () => {
      const e = AppException.test()
      getUserByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))
      const result = await jwt.validate({ sub: user.id })

      expect(result).toBeNull()
    })
  })

  describe('refresh', () => {
    it('should returns success with correct token when TokenService.refresh success', async () => {
      const result = await jwt.refresh(userToken.refreshToken)

      expect(result).toStrictEqual(AppResult.success(userToken))
      expect(nestTokenService.refresh).toHaveBeenCalledExactlyOnceWith(
        userToken.refreshToken,
      )
    })

    it('should returns failed with InvalidRefreshTokenException when TokenService.refresh failed with RefreshTokenError invalid', async () => {
      nestTokenService.refresh.mockRejectedValueOnce(
        new RefreshTokenError('invalid'),
      )
      const result = await jwt.refresh(userToken.refreshToken)

      expect(result).toStrictEqual(
        AppResult.failed(
          new InvalidRefreshTokenException(
            'Refresh token tidak valid. Silakan masuk kembali.',
          ),
        ),
      )
    })

    it('should returns failed with InvalidRefreshTokenException when TokenService.refresh failed with RefreshTokenError expired', async () => {
      nestTokenService.refresh.mockRejectedValueOnce(
        new RefreshTokenError('expired'),
      )
      const result = await jwt.refresh(userToken.refreshToken)

      expect(result).toStrictEqual(
        AppResult.failed(
          new InvalidRefreshTokenException(
            'Refresh token telah kedaluwarsa. Silakan masuk kembali.',
          ),
        ),
      )
    })

    it('should returns failed with InvalidRefreshTokenException when TokenService.refresh failed with RefreshTokenError reused', async () => {
      nestTokenService.refresh.mockRejectedValueOnce(
        new RefreshTokenError('reused'),
      )
      const result = await jwt.refresh(userToken.refreshToken)

      expect(result).toStrictEqual(
        AppResult.failed(
          new InvalidRefreshTokenException(
            'Refresh token sudah pernah digunakan. Silakan masuk kembali.',
          ),
        ),
      )
    })

    it('should returns failed when TokenService.refresh failed', async () => {
      nestTokenService.refresh.mockRejectedValueOnce(new Error('error'))
      const result = await jwt.refresh(userToken.refreshToken)

      expect(result).toStrictEqual(
        AppResult.failed(new UnexpectedException('Error: error')),
      )
    })
  })

  describe('revokeAll', () => {
    it('should return success with null when TokenService.revokeAll success', async () => {
      const result = await jwt.revokeAll('userId')

      expect(result).toStrictEqual(AppResult.success(null))
      expect(nestTokenService.revokeAll).toHaveBeenCalledExactlyOnceWith(
        'userId',
      )
    })

    it('should return failed with UnexpectedException when TokenService.revokeAll failed', async () => {
      nestTokenService.revokeAll.mockRejectedValueOnce(new Error('error'))
      const result = await jwt.revokeAll('userId')

      expect(result).toStrictEqual(
        AppResult.failed(new UnexpectedException('Error: error')),
      )
    })
  })
})
