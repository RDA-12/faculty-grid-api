import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ForbiddenException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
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
import { Rank, RankType } from '../../employment/entities/rank.entity.js'
import { FunctionalTitle } from '../../employment/entities/functional-title.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import {
  UpdateStaffParams,
  UpdateStaffUseCase,
} from './update-staff.use-case.js'

describe('UpdateStaffUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'user-id',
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

  const asnRank = new Rank({
    id: 'asn-rank-id',
    name: 'Penata Muda (III/a)',
    shortName: 'Penda III/a',
    type: RankType.asn,
  })
  const militaryRank = new Rank({
    id: 'military-rank-id',
    name: 'Mayor',
    shortName: 'May',
    type: RankType.military,
  })
  const functionalTitle = new FunctionalTitle({
    id: 'functional-title-id',
    name: 'Pranata Komputer',
  })
  const staff = new Staff({
    id: 'staff-id',
    name: 'Budi Santoso',
    displayName: 'Budi Santoso, S.Kom.',
    facultyId: null,
    programId: 'program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: asnRank.id,
    functionalTitleId: functionalTitle.id,
    academicDegree: AcademicDegree.bachelor,
  })

  let staffRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateStaffUseCase: UpdateStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(staff)),
            update: vi.fn().mockResolvedValue(AppResult.success(staff)),
          },
        },
        {
          provide: GetRankByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(asnRank)),
          },
        },
        {
          provide: GetFunctionalTitleByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        UpdateStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    updateStaffUseCase = moduleRef.get(UpdateStaffUseCase)
  })

  it('should update ASN staff when rank type is asn and bypass scope check for admin', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.bachelor,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should propagate NotFoundException for non-admin when staff does not exist', async () => {
    const notFound = new NotFoundException('Staf tidak ditemukan.')
    vi.spyOn(staffRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateStaffParams({
      id: 'missing-id',
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.bachelor,
      actor: programAdminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should check existing scope once and skip target check when non-admin keeps same facultyId and programId', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: 'Budi Updated',
      displayName: staff.displayName,
      facultyId: null,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.bachelor,
      actor: programAdminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        facultyId: null,
        programId: staff.programId,
      }),
    )
    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should fail with ForbiddenException before validating references when existing staff is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.bachelor,
      actor: programAdminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should check both existing and target scopes when faculty admin moves faculty staff to program within faculty', async () => {
    vi.spyOn(staffRepository, 'getById').mockResolvedValueOnce(
      AppResult.success(
        new Staff({
          id: staff.id,
          name: staff.name,
          displayName: staff.displayName,
          facultyId: 'faculty-id',
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
        }),
      ),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: null,
      programId: 'program-id',
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.bachelor,
      actor: facultyAdminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      1,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: 'faculty-id',
        programId: null,
      }),
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      2,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: null,
        programId: 'program-id',
      }),
    )
    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should fail with ForbiddenException when target scope is out of scope on move', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute')
      .mockResolvedValueOnce(AppResult.success(null))
      .mockResolvedValueOnce(AppResult.failed(forbidden))
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: null,
      programId: null,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.bachelor,
      actor: programAdminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledTimes(2)
    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should fail with InvalidRequestException when both facultyId and programId are set', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.bachelor,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: 'program-id',
            constraints: ['facultyId and programId cannot both be set'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when ASN staff has null rankId', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: null,
            constraints: ['rankId is required when employmentStatus is asn'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when military staff uses asn rank', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: asnRank.id,
            constraints: [
              'rank type asn does not match employmentStatus military',
            ],
          }),
        ]),
      ),
    )
  })

  it('should update military staff when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should update contract staff with null rankId', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should propagate NotFoundException when rankId does not exist', async () => {
    const notFound = new NotFoundException('rank not found')
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      employmentStatus: EmploymentStatus.asn,
      rankId: 'missing-rank',
      academicDegree: AcademicDegree.bachelor,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when StaffRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
