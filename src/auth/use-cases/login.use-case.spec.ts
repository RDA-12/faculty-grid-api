import { CredentialRepository } from '../repositories/credential.repository.js'
import { Test } from '@nestjs/testing'
import { LoginParams, LoginUseCase } from './login.use-case.js'
import {
  UserCredential,
  UserToken,
} from '../entities/user-credential.entity.js'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  InvalidCredentialException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AppPasswordHasher } from '../utils/app-password-hasher.util.js'
import { JWT } from '../utils/jwt.util.js'

describe('LoginUseCase', () => {
  const params = new LoginParams({
    email: 'email@email.com',
    password: 'password',
  })
  const userCredentials = new UserCredential({
    userId: 'id',
    hashedPassword: 'hashed',
  })
  const userToken: UserToken = new UserToken({
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresIn: 10,
  })
  let passwordHasher: { verify: ReturnType<typeof vi.fn> }
  let credentialRepository: { getByEmail: ReturnType<typeof vi.fn> }
  let jwt: { issue: ReturnType<typeof vi.fn> }
  let loginUseCase: LoginUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: AppPasswordHasher,
          useValue: {
            verify: vi.fn().mockResolvedValue(AppResult.success(true)),
          },
        },
        {
          provide: CredentialRepository,
          useValue: {
            getByEmail: vi
              .fn()
              .mockResolvedValue(AppResult.success(userCredentials)),
          },
        },
        {
          provide: JWT,
          useValue: {
            issue: vi.fn().mockResolvedValue(AppResult.success(userToken)),
          },
        },
        LoginUseCase,
      ],
    }).compile()

    passwordHasher = moduleRef.get(AppPasswordHasher)
    credentialRepository = moduleRef.get(CredentialRepository)
    jwt = moduleRef.get(JWT)
    loginUseCase = moduleRef.get(LoginUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should calls each process once', async () => {
    await loginUseCase.execute(params)

    expect(credentialRepository.getByEmail).toHaveBeenCalledExactlyOnceWith(
      params.email,
    )
    expect(passwordHasher.verify).toHaveBeenCalledExactlyOnceWith(
      params.password,
      userCredentials.hashedPassword,
    )
    expect(jwt.issue).toHaveBeenCalledExactlyOnceWith(userCredentials.userId)
  })

  it('should return correct token', async () => {
    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(userToken))
  })

  it('should return failed with InvalidCredentialException when CredentialRepository.getByEmail returns NotFoundException', async () => {
    credentialRepository.getByEmail.mockResolvedValueOnce(
      AppResult.failed(
        new NotFoundException('Kredensial pengguna tidak ditemukan.'),
      ),
    )
    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(
      AppResult.failed(new InvalidCredentialException()),
    )
    expect(passwordHasher.verify).not.toHaveBeenCalled()
    expect(jwt.issue).not.toHaveBeenCalled()
  })

  it('should return failed when CredentialRepository.getByEmail fails with non-NotFoundException', async () => {
    const e = AppException.test()
    vi.spyOn(credentialRepository, 'getByEmail').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
    expect(passwordHasher.verify).not.toHaveBeenCalled()
    expect(jwt.issue).not.toHaveBeenCalled()
  })

  it('should return failed with InvalidCredentialException when password is wrong', async () => {
    passwordHasher.verify.mockResolvedValueOnce(AppResult.success(false))

    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(
      AppResult.failed(new InvalidCredentialException()),
    )
    expect(jwt.issue).not.toHaveBeenCalled()
  })

  it('should return failed when AppPasswordHasher.verify failed', async () => {
    const e = AppException.test()
    vi.spyOn(passwordHasher, 'verify').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
    expect(jwt.issue).not.toHaveBeenCalled()
  })

  it('should return failed when TokenService.issue failed', async () => {
    const e = AppException.test()
    vi.spyOn(jwt, 'issue').mockResolvedValueOnce(AppResult.failed(e))
    const result = await loginUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
