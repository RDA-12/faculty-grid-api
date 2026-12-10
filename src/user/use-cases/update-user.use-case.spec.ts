import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
  ForbiddenException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { Faculty } from '../../organization/entities/faculty.entity.js'
import {
  Program,
  ProgramDegreeLevel,
} from '../../organization/entities/program.entity.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { UserRepository } from '../repositories/user.repository.js'
import { UpdateUserParams, UpdateUserUseCase } from './update-user.use-case.js'

describe('UpdateUserUseCase', () => {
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
  const faculty = new Faculty({ id: 'fac-1', name: 'Faculty 1' })
  const program = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })
  const program2InFac1 = new Program({
    id: 'prog-2',
    name: 'Program 2',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })
  const programInFac2 = new Program({
    id: 'prog-fac-2',
    name: 'Program Fac 2',
    facultyId: 'fac-2',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let userRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let getFacultyByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getProgramByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateUserUseCase: UpdateUserUseCase

  beforeAll(async () => {
    userRepository = {
      getById: vi.fn(),
      update: vi.fn(),
    }
    getFacultyByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(faculty)),
    }
    getProgramByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(program)),
    }

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: UserRepository, useValue: userRepository },
        { provide: GetFacultyByIdUseCase, useValue: getFacultyByIdUseCase },
        { provide: GetProgramByIdUseCase, useValue: getProgramByIdUseCase },
        UpdateUserUseCase,
      ],
    }).compile()

    updateUserUseCase = moduleRef.get(UpdateUserUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should update another user with admin role without calling faculty or program lookup', async () => {
    const adminRole = new UserRole({ role: Role.admin })
    const params = new UpdateUserParams({
      id: 'target-1',
      actor: adminActor,
      name: 'Updated Name',
      email: 'updated@university.ac.id',
      roles: [adminRole],
    })
    const expected = new AuthzUser({
      id: params.id,
      name: params.name,
      email: params.email,
      roles: [adminRole],
    })
    userRepository.update.mockResolvedValueOnce(AppResult.success(expected))

    const result = await updateUserUseCase.execute(params)

    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(expected))
  })

  it('should update user with multiple scoped roles after verifying faculty and program', async () => {
    const facRole = new UserRole({
      role: Role.adminFaculty,
      facultyId: 'fac-1',
    })
    const progRole = new UserRole({
      role: Role.adminProgram,
      programId: 'prog-1',
    })
    const params = new UpdateUserParams({
      id: 'target-1',
      actor: adminActor,
      name: 'Budi Updated',
      email: 'budi.updated@university.ac.id',
      roles: [facRole, progRole],
    })
    const expected = new AuthzUser({
      id: params.id,
      name: params.name,
      email: params.email,
      roles: [facRole, progRole],
    })
    userRepository.update.mockResolvedValueOnce(AppResult.success(expected))

    const result = await updateUserUseCase.execute(params)

    expect(getFacultyByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'fac-1',
    )
    expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'prog-1',
    )
    expect(userRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(expected))
  })

  it('should allow admin self-update when admin role is retained alongside extra roles', async () => {
    const adminRole = new UserRole({ role: Role.admin })
    const facRole = new UserRole({
      role: Role.adminFaculty,
      facultyId: 'fac-1',
    })
    const params = new UpdateUserParams({
      id: 'admin-1',
      actor: adminActor,
      name: 'Admin Self',
      email: 'admin.self@university.ac.id',
      roles: [adminRole, facRole],
    })
    const expected = new AuthzUser({
      id: params.id,
      name: params.name,
      email: params.email,
      roles: [adminRole, facRole],
    })
    userRepository.update.mockResolvedValueOnce(AppResult.success(expected))

    const result = await updateUserUseCase.execute(params)

    expect(getFacultyByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'fac-1',
    )
    expect(userRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(expected))
  })

  it('should return ConflictException when admin tries to remove own admin role', async () => {
    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'admin-1',
        actor: adminActor,
        name: 'Admin Self',
        email: 'admin@university.ac.id',
        roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException(
          'Tidak dapat menghapus peran admin dari akun sendiri.',
        ),
      ),
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when roles is empty', async () => {
    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [],
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'roles',
            value: [],
            constraints: ['roles must contain at least one role'],
          }),
        ]),
      ),
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when roles contain duplicate role types', async () => {
    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [
          new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
          new UserRole({ role: Role.adminFaculty, facultyId: 'fac-2' }),
        ],
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'roles',
            value: Role.adminFaculty,
            constraints: ['roles must not contain duplicate role types'],
          }),
        ]),
      ),
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when role scope fields are invalid', async () => {
    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [
          new UserRole({
            role: Role.admin,
            facultyId: 'fac-1',
            programId: 'prog-1',
          }),
          new UserRole({
            role: Role.adminFaculty,
            facultyId: null,
            programId: 'prog-1',
          }),
          new UserRole({
            role: Role.adminProgram,
            facultyId: 'fac-1',
            programId: '',
          }),
        ],
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'roles.0.facultyId',
            value: 'fac-1',
            constraints: ['facultyId must be null for admin role'],
          }),
          new InvalidRequestError({
            property: 'roles.0.programId',
            value: 'prog-1',
            constraints: ['programId must be null for admin role'],
          }),
          new InvalidRequestError({
            property: 'roles.1.facultyId',
            value: null,
            constraints: ['facultyId is required for admin-faculty role'],
          }),
          new InvalidRequestError({
            property: 'roles.1.programId',
            value: 'prog-1',
            constraints: ['programId must be null for admin-faculty role'],
          }),
          new InvalidRequestError({
            property: 'roles.2.programId',
            value: '',
            constraints: ['programId is required for admin-program role'],
          }),
          new InvalidRequestError({
            property: 'roles.2.facultyId',
            value: 'fac-1',
            constraints: ['facultyId must be null for admin-program role'],
          }),
        ]),
      ),
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return failed without updating user when faculty is not found', async () => {
    const notFound = new NotFoundException('Fakultas tidak ditemukan.')
    getFacultyByIdUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [
          new UserRole({ role: Role.adminFaculty, facultyId: 'fac-404' }),
        ],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(notFound))
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return failed without updating user when program is not found', async () => {
    const notFound = new NotFoundException('Program studi tidak ditemukan.')
    getProgramByIdUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [
          new UserRole({ role: Role.adminProgram, programId: 'prog-404' }),
        ],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(notFound))
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('should return failed when UserRepository.update fails', async () => {
    const e = AppException.test()
    userRepository.update.mockResolvedValueOnce(AppResult.failed(e))

    const result = await updateUserUseCase.execute(
      new UpdateUserParams({
        id: 'target-1',
        actor: adminActor,
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped admin-faculty actor', () => {
    const targetProgUser = new AuthzUser({
      id: 'target-prog-1',
      name: 'Program User',
      email: 'prog.user@university.ac.id',
      roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
    })

    it('should update an admin-program user within own faculty (including moving to another program in same faculty)', async () => {
      const newRole = new UserRole({
        role: Role.adminProgram,
        programId: 'prog-2',
      })
      const params = new UpdateUserParams({
        id: targetProgUser.id,
        actor: facultyAdminActor,
        name: 'Program User Updated',
        email: 'prog.updated@university.ac.id',
        roles: [newRole],
      })
      const expected = new AuthzUser({
        id: params.id,
        name: params.name,
        email: params.email,
        roles: [newRole],
      })

      userRepository.getById.mockResolvedValueOnce(
        AppResult.success(targetProgUser),
      )
      getProgramByIdUseCase.execute
        .mockResolvedValueOnce(AppResult.success(program))
        .mockResolvedValueOnce(AppResult.success(program2InFac1))
      userRepository.update.mockResolvedValueOnce(AppResult.success(expected))

      const result = await updateUserUseCase.execute(params)

      expect(userRepository.getById).toHaveBeenCalledExactlyOnceWith(
        targetProgUser.id,
      )
      expect(getProgramByIdUseCase.execute).toHaveBeenNthCalledWith(1, 'prog-1')
      expect(getProgramByIdUseCase.execute).toHaveBeenNthCalledWith(2, 'prog-2')
      expect(userRepository.update).toHaveBeenCalledExactlyOnceWith(params)
      expect(result).toStrictEqual(AppResult.success(expected))
    })

    it('should return NotFoundException when target user does not exist', async () => {
      const notFound = new NotFoundException('Pengguna tidak ditemukan.')
      userRepository.getById.mockResolvedValueOnce(AppResult.failed(notFound))

      const result = await updateUserUseCase.execute(
        new UpdateUserParams({
          id: 'missing-user',
          actor: facultyAdminActor,
          name: 'Name',
          email: 'name@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
          ],
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(notFound))
      expect(userRepository.update).not.toHaveBeenCalled()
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
        const res = await updateUserUseCase.execute(
          new UpdateUserParams({
            id: target.id,
            actor: facultyAdminActor,
            name: 'Name',
            email: 'name@university.ac.id',
            roles: [
              new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
            ],
          }),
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
              new UserRole({
                role: Role.adminProgram,
                programId: 'prog-fac-2',
              }),
            ],
          }),
        ),
      )
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(programInFac2),
      )
      const otherFacRes = await updateUserUseCase.execute(
        new UpdateUserParams({
          id: 'other-fac-prog',
          actor: facultyAdminActor,
          name: 'Name',
          email: 'name@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
          ],
        }),
      )
      expect(otherFacRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(userRepository.update).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException when trying to assign admin, admin-faculty, or another faculty program', async () => {
      const adminAssignRes = await updateUserUseCase.execute(
        new UpdateUserParams({
          id: targetProgUser.id,
          actor: facultyAdminActor,
          name: 'Name',
          email: 'name@university.ac.id',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(adminAssignRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )

      const facAssignRes = await updateUserUseCase.execute(
        new UpdateUserParams({
          id: targetProgUser.id,
          actor: facultyAdminActor,
          name: 'Name',
          email: 'name@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
          ],
        }),
      )
      expect(facAssignRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )

      userRepository.getById.mockResolvedValueOnce(
        AppResult.success(targetProgUser),
      )
      getProgramByIdUseCase.execute
        .mockResolvedValueOnce(AppResult.success(program))
        .mockResolvedValueOnce(AppResult.success(programInFac2))
      const otherProgAssignRes = await updateUserUseCase.execute(
        new UpdateUserParams({
          id: targetProgUser.id,
          actor: facultyAdminActor,
          name: 'Name',
          email: 'name@university.ac.id',
          roles: [
            new UserRole({ role: Role.adminProgram, programId: 'prog-fac-2' }),
          ],
        }),
      )
      expect(otherProgAssignRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(userRepository.update).not.toHaveBeenCalled()
    })
  })
})
