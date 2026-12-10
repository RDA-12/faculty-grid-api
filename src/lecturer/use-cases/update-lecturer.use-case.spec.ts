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
  UpdateLecturerParams,
  UpdateLecturerUseCase,
} from './update-lecturer.use-case.js'

describe('UpdateLecturerUseCase', () => {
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

  let lecturerRepository: {
    update: ReturnType<typeof vi.fn>
    getById: ReturnType<typeof vi.fn>
  }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateLecturerUseCase: UpdateLecturerUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
            update: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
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
        UpdateLecturerUseCase,
      ],
    }).compile()

    lecturerRepository = moduleRef.get(LecturerRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    updateLecturerUseCase = moduleRef.get(UpdateLecturerUseCase)
  })

  it('should update ASN lecturer when rank type is asn and bypass scope check for admin', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should check existing scope once and skip target check when non-admin keeps same programId', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: 'Budi Updated',
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
      actor: programAdminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: programAdminActor,
        programId: lecturer.programId,
      }),
    )
    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should fail with ForbiddenException before validating references when existing internal lecturer is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.doctorate,
      actor: programAdminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should check both existing and target programId when non-admin moves internal lecturer and succeed if both in scope', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: 'other-in-faculty-program-id',
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      actor: facultyAdminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      1,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        programId: lecturer.programId,
      }),
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      2,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        programId: 'other-in-faculty-program-id',
      }),
    )
    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should fail with ForbiddenException when target programId is out of scope on internal lecturer move', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute')
      .mockResolvedValueOnce(AppResult.success(null))
      .mockResolvedValueOnce(AppResult.failed(forbidden))

    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: 'other-program-id',
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      actor: programAdminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledTimes(2)
    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should fail with InvalidRequestException when ASN lecturer has null rankId', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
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

  it('should fail with InvalidRequestException when military lecturer uses asn rank', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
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

  it('should update military lecturer when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should update contract lecturer with null rankId', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when LecturerRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should return NotFoundException when lecturer does not exist', async () => {
    const notFound = new NotFoundException('lecturer not found')
    vi.spyOn(lecturerRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateLecturerParams({
      id: 'missing-id',
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should fail with InvalidRequestException when internal lecturer has null programId and employmentStatus', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      academicDegree: AcademicDegree.doctorate,
      actor: adminActor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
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

  describe('when existing lecturer is a guest', () => {
    const guest = new Lecturer({
      type: LecturerType.guest,
      id: 'guest-id',
      name: 'Tamu',
      displayName: 'Dr. Tamu, M.T.',
      programId: null,
      employmentStatus: null,
      rankId: null,
      functionalTitleId: null,
      academicDegree: AcademicDegree.master,
    })

    beforeEach(() => {
      vi.spyOn(lecturerRepository, 'getById').mockResolvedValue(
        AppResult.success(guest),
      )
    })

    it('should update guest lecturer without program, employment status, rank, or scope check for faculty and program admins', async () => {
      for (const actor of [facultyAdminActor, programAdminActor]) {
        const params = new UpdateLecturerParams({
          id: guest.id,
          name: 'Tamu Baru',
          displayName: 'Dr. Tamu Baru, M.T.',
          functionalTitleId: functionalTitle.id,
          academicDegree: AcademicDegree.doctorate,
          actor,
        })

        const result = await updateLecturerUseCase.execute(params)

        expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
        expect(lecturerRepository.update).toHaveBeenCalledWith(params)
        expect(result).toStrictEqual(AppResult.success(lecturer))
      }
      expect(getFunctionalTitleByIdUseCase.execute).toHaveBeenCalledTimes(2)
    })

    it('should fail with InvalidRequestException when guest lecturer has program, employment status, or rank', async () => {
      const params = new UpdateLecturerParams({
        id: guest.id,
        name: guest.name,
        displayName: guest.displayName,
        programId: 'program-id',
        employmentStatus: EmploymentStatus.asn,
        rankId: asnRank.id,
        academicDegree: AcademicDegree.master,
        actor: adminActor,
      })

      const result = await updateLecturerUseCase.execute(params)

      expect(lecturerRepository.update).not.toHaveBeenCalled()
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
  })
})
