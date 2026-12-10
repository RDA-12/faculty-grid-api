import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../entities/authz-user.js'
import { Role, UserRole } from '../entities/role.entity.js'
import {
  Program,
  ProgramDegreeLevel,
} from '../../organization/entities/program.entity.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from './check-scope-access.use-case.js'

describe('CheckScopeAccessUseCase', () => {
  const adminUser = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdminUser = new AuthzUser({
    id: 'fac-admin-1',
    name: 'Faculty Admin',
    email: 'fac1@university.ac.id',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
  })
  const programAdminUser = new AuthzUser({
    id: 'prog-admin-1',
    name: 'Program Admin',
    email: 'prog1@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
  })
  const multiRoleUser = new AuthzUser({
    id: 'multi-1',
    name: 'Multi Role',
    email: 'multi@university.ac.id',
    roles: [
      new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
      new UserRole({ role: Role.adminProgram, programId: 'prog-b' }),
    ],
  })

  const programInFac1 = new Program({
    id: 'prog-1',
    name: 'Program 1',
    facultyId: 'fac-1',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })
  const programBInFac2 = new Program({
    id: 'prog-b',
    name: 'Program B',
    facultyId: 'fac-2',
    degreeLevel: ProgramDegreeLevel.bachelor,
  })

  let getProgramByIdUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: CheckScopeAccessUseCase

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: GetProgramByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(programInFac1)),
          },
        },
        CheckScopeAccessUseCase,
      ],
    }).compile()

    getProgramByIdUseCase = moduleRef.get(GetProgramByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('global admin', () => {
    it('should succeed for faculty-scoped, program-scoped, and unscoped targets without calling GetProgramByIdUseCase', async () => {
      const facultyResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({ actor: adminUser, facultyId: 'fac-1' }),
      )
      const programResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({ actor: adminUser, programId: 'prog-1' }),
      )
      const unscopedResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({ actor: adminUser }),
      )

      expect(facultyResult).toStrictEqual(AppResult.success(null))
      expect(programResult).toStrictEqual(AppResult.success(null))
      expect(unscopedResult).toStrictEqual(AppResult.success(null))
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })
  })

  describe('unscoped and conflicting scope targets', () => {
    it('should return ForbiddenException for admin-faculty and admin-program on unscoped target without calling GetProgramByIdUseCase', async () => {
      const facResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({ actor: facultyAdminUser }),
      )
      const progResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({ actor: programAdminUser }),
      )

      expect(facResult).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(progResult).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException for non-admin when both facultyId and programId are set without calling GetProgramByIdUseCase', async () => {
      const facResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          facultyId: 'fac-1',
          programId: 'prog-1',
        }),
      )
      const progResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          facultyId: 'fac-1',
          programId: 'prog-1',
        }),
      )

      expect(facResult).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(progResult).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })
  })

  describe('faculty-scoped target', () => {
    it('should succeed for matching admin-faculty without calling GetProgramByIdUseCase', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          facultyId: 'fac-1',
        }),
      )

      expect(result).toStrictEqual(AppResult.success(null))
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException for admin-faculty of another faculty without calling GetProgramByIdUseCase', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          facultyId: 'fac-2',
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(new ForbiddenException()))
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException for admin-program on faculty-scoped target without calling GetProgramByIdUseCase', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          facultyId: 'fac-1',
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(new ForbiddenException()))
      expect(getProgramByIdUseCase.execute).not.toHaveBeenCalled()
    })
  })

  describe('program-scoped target', () => {
    it('should propagate NotFoundException or generic error from GetProgramByIdUseCase', async () => {
      const notFound = new NotFoundException('Program studi tidak ditemukan.')
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(notFound),
      )

      const notFoundResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          programId: 'missing-prog',
        }),
      )
      expect(notFoundResult).toStrictEqual(AppResult.failed(notFound))
      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'missing-prog',
      )

      const unexpected = AppException.test()
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(unexpected),
      )

      const unexpectedResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          programId: 'prog-1',
        }),
      )
      expect(unexpectedResult).toStrictEqual(AppResult.failed(unexpected))
    })

    it('should succeed for admin-faculty whose facultyId matches program.facultyId', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          programId: 'prog-1',
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return ForbiddenException for admin-faculty of a different faculty', async () => {
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(programBInFac2),
      )

      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: facultyAdminUser,
          programId: 'prog-b',
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-b',
      )
      expect(result).toStrictEqual(AppResult.failed(new ForbiddenException()))
    })

    it('should succeed for matching admin-program when allowProgramAdmin is true (default)', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          programId: 'prog-1',
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return ForbiddenException for matching admin-program when allowProgramAdmin is false', async () => {
      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          programId: 'prog-1',
          allowProgramAdmin: false,
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-1',
      )
      expect(result).toStrictEqual(AppResult.failed(new ForbiddenException()))
    })

    it('should return ForbiddenException for admin-program of a different program in the same faculty', async () => {
      const otherProgramInFac1 = new Program({
        id: 'prog-2',
        name: 'Program 2',
        facultyId: 'fac-1',
        degreeLevel: ProgramDegreeLevel.bachelor,
      })
      getProgramByIdUseCase.execute.mockResolvedValueOnce(
        AppResult.success(otherProgramInFac1),
      )

      const result = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: programAdminUser,
          programId: 'prog-2',
        }),
      )

      expect(getProgramByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'prog-2',
      )
      expect(result).toStrictEqual(AppResult.failed(new ForbiddenException()))
    })

    it('should handle multi-role user according to allowProgramAdmin', async () => {
      getProgramByIdUseCase.execute.mockResolvedValue(
        AppResult.success(programBInFac2),
      )

      const allowedResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: multiRoleUser,
          programId: 'prog-b',
          allowProgramAdmin: true,
        }),
      )
      expect(allowedResult).toStrictEqual(AppResult.success(null))

      const deniedResult = await checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: multiRoleUser,
          programId: 'prog-b',
          allowProgramAdmin: false,
        }),
      )
      expect(deniedResult).toStrictEqual(
        AppResult.failed(new ForbiddenException()),
      )
    })
  })
})
