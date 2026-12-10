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
import { Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { Rank, RankType } from '../../employment/entities/rank.entity.js'
import { FunctionalTitle } from '../../employment/entities/functional-title.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import {
  CreateLecturerParams,
  CreateLecturerUseCase,
} from './create-lecturer.use-case.js'

describe('CreateLecturerUseCase', () => {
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
    name: 'Lektor',
  })
  const lecturer = new Lecturer({
    type: LecturerType.internal,
    id: 'lecturer-id',
    name: 'Budi Santoso',
    displayName: 'Dr. Budi Santoso, S.T., M.T.',
    programId: 'program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: asnRank.id,
    functionalTitleId: functionalTitle.id,
    academicDegree: AcademicDegree.doctorate,
  })

  let lecturerRepository: { save: ReturnType<typeof vi.fn> }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let createLecturerUseCase: CreateLecturerUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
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
        CreateLecturerUseCase,
      ],
    }).compile()

    lecturerRepository = moduleRef.get(LecturerRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    createLecturerUseCase = moduleRef.get(CreateLecturerUseCase)
  })

  it('should create ASN lecturer when rank type is asn', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      asnRank.id,
    )
    expect(
      getFunctionalTitleByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith(functionalTitle.id)
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: adminActor,
        programId: lecturer.programId,
      }),
    )
    expect(lecturerRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should propagate ForbiddenException and skip save when internal lecturer program is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: 'other-program-id',
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      createdBy: programAdminActor.id,
      actor: programAdminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        programId: 'other-program-id',
      }),
    )
    expect(lecturerRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should fail with InvalidRequestException when ASN lecturer has null rankId', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.save).not.toHaveBeenCalled()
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

  it('should fail with InvalidRequestException when ASN lecturer uses military rank', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(lecturerRepository.save).not.toHaveBeenCalled()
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

  it('should create military lecturer when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should fail with InvalidRequestException when military lecturer has null rankId', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: null,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(lecturerRepository.save).not.toHaveBeenCalled()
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

  it('should fail with InvalidRequestException when military lecturer uses asn rank', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(lecturerRepository.save).not.toHaveBeenCalled()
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

  it('should create contract lecturer with null rankId without checking rankRepository', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should create contract lecturer with an existing rank of any type', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.bachelor,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      militaryRank.id,
    )
    expect(lecturerRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should propagate NotFoundException when rankId does not exist', async () => {
    const notFound = new NotFoundException('rank not found')
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: 'missing-rank',
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(lecturerRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(lecturerRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when LecturerRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should create guest lecturer without program, employment status, rank, or scope check for faculty and program admins', async () => {
    for (const actor of [facultyAdminActor, programAdminActor]) {
      const params = new CreateLecturerParams({
        type: LecturerType.guest,
        name: 'Tamu',
        displayName: 'Dr. Tamu, M.T.',
        functionalTitleId: functionalTitle.id,
        academicDegree: AcademicDegree.doctorate,
        createdBy: actor.id,
        actor,
      })

      const result = await createLecturerUseCase.execute(params)

      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
      expect(lecturerRepository.save).toHaveBeenCalledWith(params)
      expect(result).toStrictEqual(AppResult.success(lecturer))
    }
    expect(getFunctionalTitleByIdUseCase.execute).toHaveBeenCalledTimes(2)
  })

  it('should fail with InvalidRequestException when guest lecturer has program, employment status, or rank', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.guest,
      name: 'Tamu',
      displayName: 'Dr. Tamu, M.T.',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: 'program-id',
            constraints: ['programId must be null for guest lecturer'],
          }),
          new InvalidRequestError({
            property: 'employmentStatus',
            value: EmploymentStatus.asn,
            constraints: ['employmentStatus must be null for guest lecturer'],
          }),
          new InvalidRequestError({
            property: 'rankId',
            value: asnRank.id,
            constraints: ['rankId must be null for guest lecturer'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when internal lecturer has no program or employment status', async () => {
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: lecturer.name,
      displayName: lecturer.displayName,
      academicDegree: AcademicDegree.doctorate,
      createdBy: 'user-id',
      actor: adminActor,
    })

    const result = await createLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: null,
            constraints: ['programId is required for internal lecturer'],
          }),
          new InvalidRequestError({
            property: 'employmentStatus',
            value: null,
            constraints: ['employmentStatus is required for internal lecturer'],
          }),
        ]),
      ),
    )
  })
})
