import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException, ConflictException } from '../../common/app-exception.js'
import { UserRepository } from '../repositories/user.repository.js'
import { DeleteUserParams, DeleteUserUseCase } from './delete-user.use-case.js'

describe('DeleteUserUseCase', () => {
  let userRepository: { deleteById: ReturnType<typeof vi.fn> }
  let deleteUserUseCase: DeleteUserUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: UserRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteUserUseCase,
      ],
    }).compile()

    userRepository = moduleRef.get(UserRepository)
    deleteUserUseCase = moduleRef.get(DeleteUserUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should return ConflictException when actor tries to delete own account', async () => {
    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: 'user-1', actorId: 'user-1' }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException('Tidak dapat menghapus akun sendiri.'),
      ),
    )
    expect(userRepository.deleteById).not.toHaveBeenCalled()
  })

  it('should call UserRepository.deleteById once and return success when deleting another user', async () => {
    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: 'target-1', actorId: 'admin-1' }),
    )

    expect(userRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'target-1',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed when UserRepository.deleteById fails', async () => {
    const e = AppException.test()
    userRepository.deleteById.mockResolvedValueOnce(AppResult.failed(e))

    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: 'target-1', actorId: 'admin-1' }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
