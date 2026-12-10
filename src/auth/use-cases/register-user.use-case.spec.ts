import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ForbiddenException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
import { User } from '../../user/entities/user.entity.js'
import {
  CreateUserParams,
  CreateUserUseCase,
} from '../../user/use-cases/create-user.use-case.js'
import { UserCredential } from '../entities/user-credential.entity.js'
import { CredentialRepository } from '../repositories/credential.repository.js'
import { AppPasswordHasher } from '../utils/app-password-hasher.util.js'
import { Role, UserRole, UserRoles } from '../../authz/entities/role.entity.js'
import {
  AssignRoleParams,
  AssignRoleUseCase,
} from '../../authz/use-cases/assign-role.use-case.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { Faculty } from '../../organization/entities/faculty.entity.js'
import {
  Program,
  ProgramDegreeLevel,
} from '../../organization/entities/program.entity.js'
import {
  RegisterUserParams,
  RegisterUserUseCase,
} from './register-user.use-case.js'

describe('RegisterUserUseCase', () => {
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
  const programAdminActor = new AuthzUser({
    id: 'prog-admin-1',
    name: 'Program Admin',
    email: 'prog1@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
  })
  const user = new User({
    id: 'user-1',
    name: 'Budi Santoso',
    email: 'budi@university.ac.id',
  })
  const creds = new UserCredential({
    userId: user.id,
    hashedPassword: 'hashed-password',
  })
  const faculty = new Faculty({ id: 'fac-1', name: 'Faculty 1' })
  const program = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let credentialRepository: { save: ReturnType<typeof vi.fn> }
  let createUserUseCase: { execute: ReturnType<typeof vi.fn> }
  let passwordHasher: { hash: ReturnType<typeof vi.fn> }
  let assignRoleUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFacultyByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getProgramByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let registerUserUseCase: RegisterUserUseCase

  beforeAll(async () => {
    credentialRepository = {
      save: vi.fn().mockResolvedValue(AppResult.success(creds)),
    }
    createUserUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(user)),
    }
    passwordHasher = {
      hash: vi.fn().mockResolvedValue(AppResult.success(creds.hashedPassword)),
    }
    assignRoleUseCase = {
      execute: vi.fn(),
    }
    getFacultyByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(faculty)),
    }
    getProgramByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(program)),
    }

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: CredentialRepository, useValue: credentialRepository },
        { provide: CreateUserUseCase, useValue: createUserUseCase },
        { provide: AppPasswordHasher, useValue: passwordHasher },
        { provide: AssignRoleUseCase, useValue: assignRoleUseCase },
        { provide: GetFacultyByIdUseCase, useValue: getFacultyByIdUseCase },
        { provide: GetProgramByIdUseCase, useValue: getProgramByIdUseCase },
        RegisterUserUseCase,
      ],
    }).compile()

    registerUserUseCase = moduleRef.get(RegisterUserUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should register user with admin role without calling faculty or program lookup', async () => {
    const adminRole = new UserRole({ role: Role.admin })
    assignRoleUseCase.execute.mockResolvedValueOnce(
      AppResult.success(new UserRoles({ userId: user.id, roles: [adminRole] })),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [adminRole],
      }),
    )

    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(passwordHasher.hash).toHaveBeenCalledExactlyOnceWith('password1234')
    expect(createUserUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CreateUserParams({ name: user.name, email: user.email }),
    )
    expect(assignRoleUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new AssignRoleParams({
        userId: user.id,
        role: Role.admin,
      }),
    )
    expect(credentialRepository.save).toHaveBeenCalledExactlyOnceWith(
      user.id,
      creds.hashedPassword,
    )
    expect(result).toStrictEqual(
      AppResult.success(
        new AuthzUser({
          id: user.id,
          name: user.name,
          email: user.email,
          roles: [adminRole],
        }),
      ),
    )
  })

  it('should register user with multiple scoped roles (admin-faculty and admin-program)', async () => {
    const facRole = new UserRole({
      role: Role.adminFaculty,
      facultyId: 'fac-1',
    })
    const progRole = new UserRole({
      role: Role.adminProgram,
      programId: 'prog-1',
    })
    assignRoleUseCase.execute
      .mockResolvedValueOnce(
        AppResult.success(new UserRoles({ userId: user.id, roles: [facRole] })),
      )
      .mockResolvedValueOnce(
        AppResult.success(
          new UserRoles({ userId: user.id, roles: [facRole, progRole] }),
        ),
      )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [facRole, progRole],
      }),
    )

    expect(getFacultyByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'fac-1',
    )
    expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'prog-1',
    )
    expect(assignRoleUseCase.execute).toHaveBeenNthCalledWith(
      1,
      new AssignRoleParams({
        userId: user.id,
        role: Role.adminFaculty,
        facultyId: 'fac-1',
      }),
    )
    expect(assignRoleUseCase.execute).toHaveBeenNthCalledWith(
      2,
      new AssignRoleParams({
        userId: user.id,
        role: Role.adminProgram,
        programId: 'prog-1',
      }),
    )
    expect(result).toStrictEqual(
      AppResult.success(
        new AuthzUser({
          id: user.id,
          name: user.name,
          email: user.email,
          roles: [facRole, progRole],
        }),
      ),
    )
  })

  it('should return InvalidRequestException when roles is empty', async () => {
    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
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
    expect(passwordHasher.hash).not.toHaveBeenCalled()
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
    expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when roles contain duplicate role types', async () => {
    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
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
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when role scope fields are invalid', async () => {
    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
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
    expect(passwordHasher.hash).not.toHaveBeenCalled()
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
  })

  it('should return failed without creating user when faculty is not found', async () => {
    const notFound = new NotFoundException('Fakultas tidak ditemukan.')
    getFacultyByIdUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [
          new UserRole({ role: Role.adminFaculty, facultyId: 'fac-404' }),
        ],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(notFound))
    expect(passwordHasher.hash).not.toHaveBeenCalled()
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
    expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed without creating user when program is not found', async () => {
    const notFound = new NotFoundException('Program studi tidak ditemukan.')
    getProgramByIdUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [
          new UserRole({ role: Role.adminProgram, programId: 'prog-404' }),
        ],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(notFound))
    expect(passwordHasher.hash).not.toHaveBeenCalled()
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
    expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when AppPasswordHasher.hash fails', async () => {
    passwordHasher.hash.mockResolvedValueOnce(
      AppResult.failed(AppException.test()),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
    expect(createUserUseCase.execute).not.toHaveBeenCalled()
    expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when CreateUserUseCase fails', async () => {
    createUserUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(AppException.test()),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
    expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when AssignRoleUseCase fails', async () => {
    assignRoleUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(AppException.test()),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
    expect(credentialRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when CredentialRepository.save fails', async () => {
    assignRoleUseCase.execute.mockResolvedValueOnce(
      AppResult.success(
        new UserRoles({
          userId: user.id,
          roles: [new UserRole({ role: Role.admin })],
        }),
      ),
    )
    credentialRepository.save.mockResolvedValueOnce(
      AppResult.failed(AppException.test()),
    )

    const result = await registerUserUseCase.execute(
      new RegisterUserParams({
        actor: adminActor,
        name: user.name,
        email: user.email,
        password: 'password1234',
        roles: [new UserRole({ role: Role.admin })],
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
  })

  describe('scoped actors', () => {
    const programInOtherFac = new Program({
      id: 'prog-fac-2',
      name: 'Program Fac 2',
      facultyId: 'fac-2',
      degreeLevel: ProgramDegreeLevel.bachelor,
    })
    const siblingProgramInFac1 = new Program({
      id: 'prog-2',
      name: 'Program 2',
      facultyId: 'fac-1',
      degreeLevel: ProgramDegreeLevel.bachelor,
    })

    it('should allow admin-faculty to register peer admin-faculty in own faculty', async () => {
      const peerRole = new UserRole({
        role: Role.adminFaculty,
        facultyId: 'fac-1',
      })
      assignRoleUseCase.execute.mockResolvedValueOnce(
        AppResult.success(
          new UserRoles({ userId: user.id, roles: [peerRole] }),
        ),
      )

      const result = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: facultyAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [peerRole],
        }),
      )

      expect(getFacultyByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'fac-1',
      )
      expect(createUserUseCase.execute).toHaveBeenCalledOnce()
      expect(result).toStrictEqual(
        AppResult.success(
          new AuthzUser({
            id: user.id,
            name: user.name,
            email: user.email,
            roles: [peerRole],
          }),
        ),
      )
    })

    it('should allow admin-faculty to register admin-program in own faculty', async () => {
      const progRole = new UserRole({
        role: Role.adminProgram,
        programId: 'prog-1',
      })
      assignRoleUseCase.execute.mockResolvedValueOnce(
        AppResult.success(
          new UserRoles({ userId: user.id, roles: [progRole] }),
        ),
      )

      const result = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: facultyAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [progRole],
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(createUserUseCase.execute).toHaveBeenCalledOnce()
      expect(result).toStrictEqual(
        AppResult.success(
          new AuthzUser({
            id: user.id,
            name: user.name,
            email: user.email,
            roles: [progRole],
          }),
        ),
      )
    })

    it('should return ForbiddenException for admin-faculty assigning admin, other faculty, or other faculty program', async () => {
      const adminRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: facultyAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(adminRes).toStrictEqual(AppResult.failed(new ForbiddenException()))

      const otherFacRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: facultyAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [
            new UserRole({ role: Role.adminFaculty, facultyId: 'fac-2' }),
          ],
        }),
      )
      expect(otherFacRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )

      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(programInOtherFac),
      )
      const otherFacProgRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: facultyAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [
            new UserRole({ role: Role.adminProgram, programId: 'prog-fac-2' }),
          ],
        }),
      )
      expect(otherFacProgRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )

      expect(passwordHasher.hash).not.toHaveBeenCalled()
      expect(createUserUseCase.execute).not.toHaveBeenCalled()
      expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
      expect(credentialRepository.save).not.toHaveBeenCalled()
    })

    it('should allow admin-program to register peer admin-program in own program', async () => {
      const peerRole = new UserRole({
        role: Role.adminProgram,
        programId: 'prog-1',
      })
      assignRoleUseCase.execute.mockResolvedValueOnce(
        AppResult.success(
          new UserRoles({ userId: user.id, roles: [peerRole] }),
        ),
      )

      const result = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: programAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [peerRole],
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(createUserUseCase.execute).toHaveBeenCalledOnce()
      expect(result).toStrictEqual(
        AppResult.success(
          new AuthzUser({
            id: user.id,
            name: user.name,
            email: user.email,
            roles: [peerRole],
          }),
        ),
      )
    })

    it('should return ForbiddenException for admin-program assigning admin, admin-faculty, or another program', async () => {
      const adminRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: programAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(adminRes).toStrictEqual(AppResult.failed(new ForbiddenException()))

      const facRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: programAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [
            new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
          ],
        }),
      )
      expect(facRes).toStrictEqual(AppResult.failed(new ForbiddenException()))

      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(siblingProgramInFac1),
      )
      const otherProgRes = await registerUserUseCase.execute(
        new RegisterUserParams({
          actor: programAdminActor,
          name: user.name,
          email: user.email,
          password: 'password1234',
          roles: [
            new UserRole({ role: Role.adminProgram, programId: 'prog-2' }),
          ],
        }),
      )
      expect(otherProgRes).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )

      expect(passwordHasher.hash).not.toHaveBeenCalled()
      expect(createUserUseCase.execute).not.toHaveBeenCalled()
      expect(assignRoleUseCase.execute).not.toHaveBeenCalled()
      expect(credentialRepository.save).not.toHaveBeenCalled()
    })
  })
})
