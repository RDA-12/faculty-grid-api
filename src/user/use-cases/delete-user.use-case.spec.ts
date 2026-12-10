import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  Program,
  ProgramDegreeLevel,
} from '../../organization/entities/program.entity.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { UserRepository } from '../repositories/user.repository.js'
import { DeleteUserParams, DeleteUserUseCase } from './delete-user.use-case.js'

describe('DeleteUserUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdminActor = new AuthzUser({
    id: 'fac-admin-1',
    name: 'Faculty Admin',
    email: 'fac1@university.ac.id',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
  })
  const programInFac1 = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })
  const programInFac2 = new Program({
    id: 'prog-2',
    name: 'Program 2',
    facultyId: 'fac-2',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let userRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let getProgramByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteUserUseCase: DeleteUserUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: UserRepository,
          useValue: {
            getById: vi.fn(),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: GetProgramByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(programInFac1)),
          },
        },
        DeleteUserUseCase,
      ],
    }).compile()

    userRepository = moduleRef.get(UserRepository)
    getProgramByIdUseCase = moduleRef.get(GetProgramByIdUseCase)
    deleteUserUseCase = moduleRef.get(DeleteUserUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should return ConflictException when actor tries to delete own account', async () => {
    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: adminActor.id, actor: adminActor }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException('Tidak dapat menghapus akun sendiri.'),
      ),
    )
    expect(userRepository.getById).not.toHaveBeenCalled()
    expect(userRepository.deleteById).not.toHaveBeenCalled()
  })

  it('should call UserRepository.deleteById once without checking target when actor is global admin', async () => {
    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: 'target-1', actor: adminActor }),
    )

    expect(userRepository.getById).not.toHaveBeenCalled()
    expect(userRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'target-1',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed when UserRepository.deleteById fails', async () => {
    const e = AppException.test()
    userRepository.deleteById.mockResolvedValueOnce(AppResult.failed(e))

    const result = await deleteUserUseCase.execute(
      new DeleteUserParams({ id: 'target-1', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped admin-faculty actor', () => {
    it('should delete an admin-program user belonging to own faculty', async () => {
      userRepository.getById.mockResolvedValueOnce(
        AppResult.success(
          new AuthzUser({
            id: 'prog-user-1',
            name: 'Prog User',
            email: 'prog@university.ac.id',
            roles: [
              new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
            ],
          }),
        ),
      )

      const result = await deleteUserUseCase.execute(
        new DeleteUserParams({ id: 'prog-user-1', actor: facultyAdminActor }),
      )

      expect(userRepository.getById).toHaveBeenCalledExactlyOnceWith(
        'prog-user-1',
      )
      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(userRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
        'prog-user-1',
      )
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return success idempotently when target user is not found', async () => {
      userRepository.getById.mockResolvedValueOnce(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )

      const result = await deleteUserUseCase.execute(
        new DeleteUserParams({ id: 'missing-id', actor: facultyAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.success(null))
      expect(userRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should propagate non-404 errors from UserRepository.getById or GetProgramByIdUseCase', async () => {
      const e = AppException.test()
      userRepository.getById.mockResolvedValueOnce(AppResult.failed(e))

      const repoErrRes = await deleteUserUseCase.execute(
        new DeleteUserParams({ id: 'target-1', actor: facultyAdminActor }),
      )
      expect(repoErrRes).toStrictEqual(AppResult.failed(e))

      userRepository.getById.mockResolvedValueOnce(
        AppResult.success(
          new AuthzUser({
            id: 'prog-user-1',
            name: 'Prog User',
            email: 'prog@university.ac.id',
            roles: [
              new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
            ],
          }),
        ),
      )
      getProgramByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))

      const progErrRes = await deleteUserUseCase.execute(
        new DeleteUserParams({ id: 'prog-user-1', actor: facultyAdminActor }),
      )
      expect(progErrRes).toStrictEqual(AppResult.failed(e))
      expect(userRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException when target user is admin, peer admin-faculty, multi-role, empty-role, or in another faculty', async () => {
      const targets: AuthzUser[] = [
        adminActor,
        new AuthzUser({
          id: 'peer-fac',
          name: 'Peer Fac',
          email: 'peer@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
          ],
        }),
        new AuthzUser({
          id: 'multi-user',
          name: 'Multi',
          email: 'multi@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
            new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
          ],
        }),
        new AuthzUser({
          id: 'empty-roles',
          name: 'Empty',
          email: 'empty@university.ac.id',
          roles: [],
        }),
      ]

      for (const target of targets) {
        userRepository.getById.mockResolvedValueOnce(AppResult.success(target))
        const res = await deleteUserUseCase.execute(
          new DeleteUserParams({ id: target.id, actor: facultyAdminActor }),
        )
        expect(res).toStrictEqual(AppResult.failed(new ForbiddenException()))
      }

      userRepository.getById.mockResolvedValueOnce(
        AppResult.success(
          new AuthzUser({
            id: 'other-fac-prog',
            name: 'Other',
            email: 'other@university.ac.id',
            roles: [
              new UserRole({ role: Role.adminProgram, programId: 'prog-2' }),
            ],
          }),
        ),
      )
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(programInFac2),
      )
      const otherFacRes = await deleteUserUseCase.execute(
        new DeleteUserParams({
          id: 'other-fac-prog',
          actor: facultyAdminActor,
        }),
      )
      expect(otherFacRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(userRepository.deleteById).not.toHaveBeenCalled()
    })
  })
})
