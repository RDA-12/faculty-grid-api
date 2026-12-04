import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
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
  const faculty = new Faculty({ id: 'fac-1', name: 'Faculty 1' })
  const program = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let userRepository: { update: ReturnType<typeof vi.fn> }
  let getFacultyByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getProgramByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateUserUseCase: UpdateUserUseCase

  beforeAll(async () => {
    userRepository = {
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
      actorId: 'admin-1',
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
      actorId: 'admin-1',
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
      actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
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
        actorId: 'admin-1',
        name: 'Name',
        email: 'email@university.ac.id',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
