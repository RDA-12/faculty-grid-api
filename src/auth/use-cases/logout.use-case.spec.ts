import { Test } from '@nestjs/testing'
import { LogoutUseCase } from './logout.use-case.js'
import { JWT } from '../utils/jwt.util.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'

describe('LogoutUseCase', () => {
  const jwt = {
    revokeAll: vi.fn().mockResolvedValue(AppResult.success(null)),
  }
  let logoutUseCase: LogoutUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: JWT, useValue: jwt }, LogoutUseCase],
    }).compile()

    logoutUseCase = moduleRef.get(LogoutUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should call JWT.revokeAll once', async () => {
    await logoutUseCase.execute('userId')

    expect(jwt.revokeAll).toHaveBeenCalledExactlyOnceWith('userId')
  })

  it('should return success when JWT.revokeAll success', async () => {
    const result = await logoutUseCase.execute('userId')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed when JWT.revokeAll failed', async () => {
    jwt.revokeAll.mockResolvedValueOnce(AppResult.failed(AppException.test()))

    const result = await logoutUseCase.execute('userId')

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
  })
})
