import { Test } from '@nestjs/testing'
import { User } from '../entities/user.entity.js'
import { UserController } from './user.controller.js'
import {
  UpdateMeDTO,
  UpdateUserDTO,
  UsersQuery,
  UserWithRolesOut,
} from './user.dto.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  GetUsersParams,
  GetUsersUseCase,
} from '../use-cases/get-users.use-case.js'
import {
  UpdateMeParams,
  UpdateMeUseCase,
} from '../use-cases/update-me.use-case.js'
import {
  UpdateUserParams,
  UpdateUserUseCase,
} from '../use-cases/update-user.use-case.js'
import {
  DeleteUserParams,
  DeleteUserUseCase,
} from '../use-cases/delete-user.use-case.js'

describe('UserController', () => {
  const user = new User({
    id: 'id',
    name: 'name',
    email: 'email',
  })
  const authzUser = new AuthzUser({
    id: 'id',
    name: 'name',
    email: 'email',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
  })
  const paginatedAuthzUsers = new PaginatedResult({
    data: [authzUser],
    pagination: new PaginationResult({ page: 1, pageSize: 10, total: 1 }),
  })
  let getUsersUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateMeUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateUserUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteUserUseCase: { execute: ReturnType<typeof vi.fn> }
  let userController: UserController

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        {
          provide: GetUsersUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedAuthzUsers)),
          },
        },
        {
          provide: UpdateMeUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(authzUser)),
          },
        },
        {
          provide: UpdateUserUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(authzUser)),
          },
        },
        {
          provide: DeleteUserUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
      ],
    }).compile()

    getUsersUseCase = moduleRef.get(GetUsersUseCase)
    updateMeUseCase = moduleRef.get(UpdateMeUseCase)
    updateUserUseCase = moduleRef.get(UpdateUserUseCase)
    deleteUserUseCase = moduleRef.get(DeleteUserUseCase)
    userController = moduleRef.get(UserController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('getUsers', () => {
    const query = new UsersQuery({
      page: 1,
      pageSize: 10,
      search: 'name',
      role: Role.adminFaculty,
      facultyId: 'fac-1',
    })

    it('should call GetUsersUseCase once with GetUsersParams', async () => {
      await userController.getUsers(user, query)

      expect(getUsersUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetUsersParams(query),
      )
    })

    it('should return PaginatedResult of UserWithRolesOut on success', async () => {
      const result = await userController.getUsers(user, query)

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [UserWithRolesOut.fromAuthzUser(authzUser)],
            pagination: paginatedAuthzUsers.pagination,
          }),
        ),
      )
    })

    it('should return failed when GetUsersUseCase fails', async () => {
      const e = AppException.test()
      getUsersUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))

      const result = await userController.getUsers(user, query)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getMe', () => {
    it('should return UserWithRolesOut from provided AuthzUser', () => {
      const result = userController.getMe(authzUser)

      expect(result).toStrictEqual(
        AppResult.success(UserWithRolesOut.fromAuthzUser(authzUser)),
      )
    })
  })

  describe('updateMe', () => {
    const body: UpdateMeDTO = {
      name: 'Updated Name',
      email: 'updated@university.ac.id',
    }

    it('should call UpdateMeUseCase once with UpdateMeParams', async () => {
      await userController.updateMe(authzUser, body)

      expect(updateMeUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new UpdateMeParams({
          id: authzUser.id,
          name: body.name,
          email: body.email,
        }),
      )
    })

    it('should return UserWithRolesOut on success', async () => {
      const result = await userController.updateMe(authzUser, body)

      expect(result).toStrictEqual(
        AppResult.success(UserWithRolesOut.fromAuthzUser(authzUser)),
      )
    })

    it('should return failed when UpdateMeUseCase fails', async () => {
      const e = AppException.test()
      updateMeUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))

      const result = await userController.updateMe(authzUser, body)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateUser', () => {
    const body: UpdateUserDTO = {
      name: 'Updated Name',
      email: 'updated@university.ac.id',
      roles: [
        {
          role: Role.adminFaculty,
          facultyId: 'fac-1',
        },
      ],
    }

    it('should call UpdateUserUseCase once with UpdateUserParams', async () => {
      await userController.updateUser(authzUser, 'target-id', body)

      expect(updateUserUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new UpdateUserParams({
          id: 'target-id',
          actor: authzUser,
          name: body.name,
          email: body.email,
          roles: [
            new UserRole({
              role: Role.adminFaculty,
              facultyId: 'fac-1',
              programId: null,
            }),
          ],
        }),
      )
    })

    it('should return UserWithRolesOut on success', async () => {
      const result = await userController.updateUser(
        authzUser,
        'target-id',
        body,
      )

      expect(result).toStrictEqual(
        AppResult.success(UserWithRolesOut.fromAuthzUser(authzUser)),
      )
    })

    it('should return failed when UpdateUserUseCase fails', async () => {
      const e = AppException.test()
      updateUserUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))

      const result = await userController.updateUser(
        authzUser,
        'target-id',
        body,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteUser', () => {
    it('should call DeleteUserUseCase once with id and actor', async () => {
      await userController.deleteUser(authzUser, 'target-id')

      expect(deleteUserUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new DeleteUserParams({ id: 'target-id', actor: authzUser }),
      )
    })

    it('should return undefined on success', async () => {
      const result = await userController.deleteUser(authzUser, 'target-id')

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteUserUseCase fails', async () => {
      const e = AppException.test()
      deleteUserUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))

      const result = await userController.deleteUser(authzUser, 'target-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
