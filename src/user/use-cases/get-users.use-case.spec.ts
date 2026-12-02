import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { UserRepository } from '../repositories/user.repository.js'
import { GetUsersParams, GetUsersUseCase } from './get-users.use-case.js'

describe('GetUsersUseCase', () => {
  const params = new GetUsersParams({
    page: 1,
    pageSize: 10,
    search: 'Budi',
    role: Role.adminFaculty,
    facultyId: 'fac-1',
  })
  const paginatedUsers = new PaginatedResult({
    data: [
      new AuthzUser({
        id: 'user-1',
        name: 'Budi Santoso',
        email: 'budi@university.ac.id',
        roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
      }),
    ],
    pagination: new PaginationResult({ page: 1, pageSize: 10, total: 1 }),
  })

  let userRepository: { getAll: ReturnType<typeof vi.fn> }
  let getUsersUseCase: GetUsersUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: UserRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedUsers)),
          },
        },
        GetUsersUseCase,
      ],
    }).compile()

    userRepository = moduleRef.get(UserRepository)
    getUsersUseCase = moduleRef.get(GetUsersUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should call UserRepository.getAll once with params', async () => {
    await getUsersUseCase.execute(params)

    expect(userRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return paginated users when UserRepository.getAll succeeds', async () => {
    const result = await getUsersUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(paginatedUsers))
  })

  it('should return failed when UserRepository.getAll fails', async () => {
    const e = AppException.test()
    userRepository.getAll.mockResolvedValueOnce(AppResult.failed(e))

    const result = await getUsersUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
