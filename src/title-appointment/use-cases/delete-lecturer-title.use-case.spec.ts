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
import { LecturerTitle } from '../entities/lecturer-title.entity.js'
import { LecturerTitleRepository } from '../repositories/lecturer-title.repository.js'
import {
  DeleteLecturerTitleParams,
  DeleteLecturerTitleUseCase,
} from './delete-lecturer-title.use-case.js'

describe('DeleteLecturerTitleUseCase', () => {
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

  const assignment = new LecturerTitle({
    id: 'assignment-id',
    lecturerId: 'lecturer-id',
    titleId: 'title-id',
    facultyId: 'faculty-id',
    programId: null,
    startDate: '2026-01-01',
    endDate: null,
  })

  let lecturerTitleRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteLecturerTitleUseCase: DeleteLecturerTitleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerTitleRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(assignment)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteLecturerTitleUseCase,
      ],
    }).compile()

    lecturerTitleRepository = moduleRef.get(LecturerTitleRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    deleteLecturerTitleUseCase = moduleRef.get(DeleteLecturerTitleUseCase)
  })

  it('should skip getById and scope check and delete directly when actor is admin', async () => {
    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({ id: 'id', actor: adminActor }),
    )

    expect(lecturerTitleRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerTitleRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'id',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should check scope with allowProgramAdmin=false and delete when in scope for non-admin', async () => {
    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({
        id: assignment.id,
        actor: facultyAdminActor,
      }),
    )

    expect(lecturerTitleRepository.getById).toHaveBeenCalledExactlyOnceWith(
      assignment.id,
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: assignment.facultyId,
        programId: assignment.programId,
        allowProgramAdmin: false,
      }),
    )
    expect(lecturerTitleRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      assignment.id,
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return ForbiddenException and skip deleteById when assignment is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )

    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({
        id: assignment.id,
        actor: facultyAdminActor,
      }),
    )

    expect(lecturerTitleRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should return success (idempotent 204) when assignment does not exist for non-admin', async () => {
    vi.spyOn(lecturerTitleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(new NotFoundException('Jabatan dosen tidak ditemukan.')),
    )

    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({
        id: 'missing-id',
        actor: facultyAdminActor,
      }),
    )

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerTitleRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should propagate unexpected error from getById for non-admin', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerTitleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({
        id: assignment.id,
        actor: facultyAdminActor,
      }),
    )

    expect(lecturerTitleRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should return failed when LecturerTitleRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerTitleRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteLecturerTitleUseCase.execute(
      new DeleteLecturerTitleParams({ id: 'id', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
