import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { UserRepository } from '../repositories/user.repository.js'
import { UpdateMeParams, UpdateMeUseCase } from './update-me.use-case.js'

describe('UpdateMeUseCase', () => {
  let userRepository: { updateProfile: ReturnType<typeof vi.fn> }
  let updateMeUseCase: UpdateMeUseCase

  beforeAll(async () => {
    userRepository = {
      updateProfile: vi.fn(),
    }

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: UserRepository, useValue: userRepository },
        UpdateMeUseCase,
      ],
    }).compile()

    updateMeUseCase = moduleRef.get(UpdateMeUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should call UserRepository.updateProfile once with UpdateMeParams and return success', async () => {
    const params = new UpdateMeParams({
      id: 'user-1',
      name: 'Updated Name',
      email: 'updated@university.ac.id',
    })
    const expected = new AuthzUser({
      id: params.id,
      name: params.name,
      email: params.email,
      roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
    })
    userRepository.updateProfile.mockResolvedValueOnce(
      AppResult.success(expected),
    )

    const result = await updateMeUseCase.execute(params)

    expect(userRepository.updateProfile).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(expected))
  })

  it('should return failed when UserRepository.updateProfile fails', async () => {
    const e = AppException.test()
    userRepository.updateProfile.mockResolvedValueOnce(AppResult.failed(e))

    const result = await updateMeUseCase.execute(
      new UpdateMeParams({
        id: 'user-1',
        name: 'Updated Name',
        email: 'updated@university.ac.id',
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
