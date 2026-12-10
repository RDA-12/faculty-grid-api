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
import { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import {
  DeleteStaffParams,
  DeleteStaffUseCase,
} from './delete-staff.use-case.js'

describe('DeleteStaffUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [new UserRole({ role: Role.admin })],
  })
  const programAdminActor = new AuthzUser({
    id: 'prog-admin-id',
    name: 'Program Admin',
    email: 'prog@example.com',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })

  const programStaff = new Staff({
    id: 'staff-id',
    name: 'Budi Santoso',
    displayName: 'Budi Santoso',
    facultyId: null,
    programId: 'program-id',
    employmentStatus: EmploymentStatus.contract,
    rankId: null,
    functionalTitleId: null,
    academicDegree: AcademicDegree.bachelor,
  })

  let staffRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteStaffUseCase: DeleteStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(programStaff)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    deleteStaffUseCase = moduleRef.get(DeleteStaffUseCase)
  })

  it('should skip getById and scope check and delete directly when actor is admin', async () => {
    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: 'id', actor: adminActor }),
    )

    expect(staffRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.deleteById).toHaveBeenCalledExactlyOnceWith('id')
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should check scope and delete staff when in scope for non-admin', async () => {
    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: programStaff.id, actor: programAdminActor }),
    )

    expect(staffRepository.getById).toHaveBeenCalledExactlyOnceWith(
      programStaff.id,
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        facultyId: null,
        programId: programStaff.programId,
      }),
    )
    expect(staffRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      programStaff.id,
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return ForbiddenException and skip deleteById when staff is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )

    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: programStaff.id, actor: programAdminActor }),
    )

    expect(staffRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should return success (idempotent 204) when staff does not exist for non-admin', async () => {
    vi.spyOn(staffRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(new NotFoundException('Staf tidak ditemukan.')),
    )

    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: 'missing-id', actor: programAdminActor }),
    )

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should propagate unexpected error from getById for non-admin', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: programStaff.id, actor: programAdminActor }),
    )

    expect(staffRepository.deleteById).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should return failed with exception when StaffRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteStaffUseCase.execute(
      new DeleteStaffParams({ id: 'id', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
