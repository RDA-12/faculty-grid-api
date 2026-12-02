import { Test } from '@nestjs/testing'
import { Role, UserRole, UserRoles } from '../entities/role.entity.js'
import { AssignRoleParams, AssignRoleUseCase } from './assign-role.use-case.js'
import { UserRoleRepository } from '../repositories/user-role.repository.js'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { Faculty } from '../../organization/entities/faculty.entity.js'
import {
  Program,
  ProgramDegreeLevel,
} from '../../organization/entities/program.entity.js'

describe('AssignRoleUseCase', () => {
  const adminParams = new AssignRoleParams({
    userId: 'userId',
    role: Role.admin,
  })
  const facultyParams = new AssignRoleParams({
    userId: 'userId',
    role: Role.adminFaculty,
    facultyId: 'fac-1',
  })
  const programParams = new AssignRoleParams({
    userId: 'userId',
    role: Role.adminProgram,
    programId: 'prog-1',
  })

  const userRoles = new UserRoles({
    userId: 'userId',
    roles: [new UserRole({ role: Role.admin })],
  })
  const faculty = new Faculty({ id: 'fac-1', name: 'Faculty 1' })
  const program = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let userRoleRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let getFacultyByIdUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let getProgramByIdUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let assignRoleUseCase: AssignRoleUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: UserRoleRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(userRoles)),
          },
        },
        {
          provide: GetFacultyByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(faculty)),
          },
        },
        {
          provide: GetProgramByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(program)),
          },
        },
        AssignRoleUseCase,
      ],
    }).compile()

    userRoleRepository = moduleRef.get(UserRoleRepository)
    getFacultyByIdUseCase = moduleRef.get(GetFacultyByIdUseCase)
    getProgramByIdUseCase = moduleRef.get(GetProgramByIdUseCase)
    assignRoleUseCase = moduleRef.get(AssignRoleUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should save admin role without calling faculty or program lookup', async () => {
    const result = await assignRoleUseCase.execute(adminParams)

    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).toHaveBeenCalledExactlyOnceWith(adminParams)
    expect(result).toStrictEqual(AppResult.success(userRoles))
  })

  it('should verify faculty and save admin-faculty role', async () => {
    const expectedRoles = new UserRoles({
      userId: 'userId',
      roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
    })
    userRoleRepository.save.mockResolvedValueOnce(
      AppResult.success(expectedRoles),
    )

    const result = await assignRoleUseCase.execute(facultyParams)

    expect(getFacultyByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'fac-1',
    )
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).toHaveBeenCalledExactlyOnceWith(
      facultyParams,
    )
    expect(result).toStrictEqual(AppResult.success(expectedRoles))
  })

  it('should verify program and save admin-program role', async () => {
    const expectedRoles = new UserRoles({
      userId: 'userId',
      roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
    })
    userRoleRepository.save.mockResolvedValueOnce(
      AppResult.success(expectedRoles),
    )

    const result = await assignRoleUseCase.execute(programParams)

    expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      'prog-1',
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).toHaveBeenCalledExactlyOnceWith(
      programParams,
    )
    expect(result).toStrictEqual(AppResult.success(expectedRoles))
  })

  it('should return InvalidRequestException when admin has facultyId or programId', async () => {
    const result = await assignRoleUseCase.execute(
      new AssignRoleParams({
        userId: 'userId',
        role: Role.admin,
        facultyId: 'fac-1',
        programId: 'prog-1',
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'facultyId',
            value: 'fac-1',
            constraints: ['facultyId must be null for admin role'],
          }),
          new InvalidRequestError({
            property: 'programId',
            value: 'prog-1',
            constraints: ['programId must be null for admin role'],
          }),
        ]),
      ),
    )
    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when admin-faculty is missing facultyId or has programId', async () => {
    const resultMissing = await assignRoleUseCase.execute(
      new AssignRoleParams({
        userId: 'userId',
        role: Role.adminFaculty,
        facultyId: '',
        programId: 'prog-1',
      }),
    )

    expect(resultMissing).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'facultyId',
            value: '',
            constraints: ['facultyId is required for admin-faculty role'],
          }),
          new InvalidRequestError({
            property: 'programId',
            value: 'prog-1',
            constraints: ['programId must be null for admin-faculty role'],
          }),
        ]),
      ),
    )

    const resultNull = await assignRoleUseCase.execute(
      new AssignRoleParams({
        userId: 'userId',
        role: Role.adminFaculty,
      }),
    )
    expect(resultNull).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'facultyId',
            value: null,
            constraints: ['facultyId is required for admin-faculty role'],
          }),
        ]),
      ),
    )

    expect(getFacultyByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).not.toHaveBeenCalled()
  })

  it('should return InvalidRequestException when admin-program is missing programId or has facultyId', async () => {
    const result = await assignRoleUseCase.execute(
      new AssignRoleParams({
        userId: 'userId',
        role: Role.adminProgram,
        facultyId: 'fac-1',
        programId: '',
      }),
    )

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: '',
            constraints: ['programId is required for admin-program role'],
          }),
          new InvalidRequestError({
            property: 'facultyId',
            value: 'fac-1',
            constraints: ['facultyId must be null for admin-program role'],
          }),
        ]),
      ),
    )
    expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    expect(userRoleRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when GetFacultyByIdUseCase fails', async () => {
    const error = new NotFoundException('Fakultas tidak ditemukan.')
    getFacultyByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(error))

    const result = await assignRoleUseCase.execute(facultyParams)

    expect(result).toStrictEqual(AppResult.failed(error))
    expect(userRoleRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when GetProgramByIdUseCase fails', async () => {
    const error = new NotFoundException('Program studi tidak ditemukan.')
    getProgramByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(error))

    const result = await assignRoleUseCase.execute(programParams)

    expect(result).toStrictEqual(AppResult.failed(error))
    expect(userRoleRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when UserRoleRepository.save failed', async () => {
    userRoleRepository.save.mockResolvedValueOnce(
      AppResult.failed(AppException.test()),
    )
    const result = await assignRoleUseCase.execute(adminParams)

    expect(result).toStrictEqual(AppResult.failed(AppException.test()))
  })
})
