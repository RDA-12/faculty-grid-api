import { Test } from '@nestjs/testing'
import {
  AppException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import {
  DeleteLecturerParams,
  DeleteLecturerUseCase,
} from './delete-lecturer.use-case.js'

describe('DeleteLecturerUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdminActor = new AuthzUser({
    id: 'fac-admin-id',
    name: 'Faculty Admin',
    email: 'fac@example.com',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'faculty-id' })],
  })
  const programAdminActor = new AuthzUser({
    id: 'prog-admin-id',
    name: 'Program Admin',
    email: 'prog@example.com',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })

  const internalLecturer = new Lecturer({
    type: LecturerType.internal,
    id: 'internal-id',
    name: 'Budi Santoso',
    displayName: 'Dr. Budi Santoso',
    programId: 'program-id',
    employmentStatus: EmploymentStatus.contract,
    rankId: null,
    functionalTitleId: null,
    academicDegree: AcademicDegree.doctorate,
  })
  const guestLecturer = new Lecturer({
    type: LecturerType.guest,
    id: 'guest-id',
    name: 'Tamu',
    displayName: 'Dr. Tamu',
    programId: null,
    employmentStatus: null,
    rankId: null,
    functionalTitleId: null,
    academicDegree: AcademicDegree.master,
  })

  let lecturerRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteLecturerUseCase: DeleteLecturerUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(internalLecturer)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteLecturerUseCase,
      ],
    }).compile()

    lecturerRepository = moduleRef.get(LecturerRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    deleteLecturerUseCase = moduleRef.get(DeleteLecturerUseCase)
  })

  it('should skip getById and scope check and delete directly when actor is admin', async () => {
    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({ id: 'id', actor: adminActor }),
    )

    expect(lecturerRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.deleteById).toHaveBeenCalledExactlyOnceWith('id')
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should check scope and delete internal lecturer when in scope for non-admin', async () => {
    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({
        id: internalLecturer.id,
        actor: programAdminActor,
      }),
    )

    expect(lecturerRepository.getById).toHaveBeenCalledExactlyOnceWith(
      internalLecturer.id,
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        programId: internalLecturer.programId,
      }),
    )
    expect(lecturerRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      internalLecturer.id,
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return ForbiddenException and skip deleteById when internal lecturer is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )

    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({
        id: internalLecturer.id,
        actor: programAdminActor,
      }),
    )

    expect(lecturerRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should skip scope check and delete guest lecturer for faculty and program admins', async () => {
    vi.spyOn(lecturerRepository, 'getById').mockResolvedValue(
      AppResult.success(guestLecturer),
    )

    for (const actor of [facultyAdminActor, programAdminActor]) {
      const result = await deleteLecturerUseCase.execute(
        new DeleteLecturerParams({ id: guestLecturer.id, actor }),
      )

      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(lecturerRepository.deleteById).toHaveBeenCalledWith(
        guestLecturer.id,
      )
      expect(result).toStrictEqual(AppResult.success(null))
    }
  })

  it('should return success (idempotent 204) when lecturer does not exist for non-admin', async () => {
    vi.spyOn(lecturerRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(new NotFoundException('Dosen tidak ditemukan.')),
    )

    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({
        id: 'missing-id',
        actor: programAdminActor,
      }),
    )

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should propagate unexpected error from getById for non-admin', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({
        id: internalLecturer.id,
        actor: programAdminActor,
      }),
    )

    expect(lecturerRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should return failed with exception when LecturerRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteLecturerUseCase.execute(
      new DeleteLecturerParams({ id: 'id', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
