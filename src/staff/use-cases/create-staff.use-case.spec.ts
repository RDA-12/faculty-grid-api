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
  CreateStaffParams,
  CreateStaffUseCase,
} from './create-staff.use-case.js'

describe('CreateStaffUseCase', () => {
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

  let staffRepository: { save: ReturnType<typeof vi.fn> }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let createStaffUseCase: CreateStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(staff)),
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
        CreateStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    createStaffUseCase = moduleRef.get(CreateStaffUseCase)
  })

  it('should create university-level ASN staff when both facultyId and programId are null', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      facultyId: null,
      programId: null,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      asnRank.id,
    )
    expect(
      getFunctionalTitleByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith(functionalTitle.id)
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: adminActor,
        facultyId: null,
        programId: null,
      }),
    )
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should create faculty-level staff when only facultyId is set', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      programId: null,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
      createdBy: facultyAdminActor.id,
      actor: facultyAdminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: 'faculty-id',
        programId: null,
      }),
    )
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should create program-level staff when only programId is set', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      facultyId: null,
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.doctorate,
      createdBy: programAdminActor.id,
      actor: programAdminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        facultyId: null,
        programId: 'program-id',
      }),
    )
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should propagate ForbiddenException and skip save when staff target is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      facultyId: null,
      programId: null,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.bachelor,
      createdBy: programAdminActor.id,
      actor: programAdminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        facultyId: null,
        programId: null,
      }),
    )
    expect(staffRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should fail with InvalidRequestException when both facultyId and programId are set without checking scope', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.save).not.toHaveBeenCalled()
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
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.save).not.toHaveBeenCalled()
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

  it('should fail with InvalidRequestException when ASN staff uses military rank', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(staffRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: militaryRank.id,
            constraints: [
              'rank type military does not match employmentStatus asn',
            ],
          }),
        ]),
      ),
    )
  })

  it('should create military staff when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should fail with InvalidRequestException when military staff has null rankId', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: null,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(staffRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: null,
            constraints: [
              'rankId is required when employmentStatus is military',
            ],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when military staff uses asn rank', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(staffRepository.save).not.toHaveBeenCalled()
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

  it('should create contract staff with null rankId without checking GetRankByIdUseCase', async () => {
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should create contract staff with an existing rank of any type', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      militaryRank.id,
    )
    expect(staffRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should propagate NotFoundException when rankId does not exist', async () => {
    const notFound = new NotFoundException('rank not found')
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: 'missing-rank',
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(staffRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(staffRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when StaffRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'save').mockResolvedValueOnce(AppResult.failed(e))
    const params = new CreateStaffParams({
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createStaffUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
