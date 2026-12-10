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
import { Title, TitleScope } from '../../organization/entities/title.entity.js'
import { GetTitleByIdUseCase } from '../../organization/user-cases/get-title-by-id.use-case.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import {
  Lecturer,
  LecturerType,
} from '../../lecturer/entities/lecturer.entity.js'
import { LecturerTitle } from '../entities/lecturer-title.entity.js'
import { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import { LecturerTitleRepository } from '../repositories/lecturer-title.repository.js'
import {
  UpdateLecturerTitleParams,
  UpdateLecturerTitleUseCase,
} from './update-lecturer-title.use-case.js'

describe('UpdateLecturerTitleUseCase', () => {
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

  const lecturer = new Lecturer({
    type: LecturerType.internal,
    id: 'lecturer-id',
    name: 'Budi Santoso',
    displayName: 'Dr. Budi Santoso',
    programId: 'program-id',
    employmentStatus: EmploymentStatus.contract,
    rankId: null,
    functionalTitleId: null,
    academicDegree: AcademicDegree.doctorate,
  })
  const programTitle = new Title({
    id: 'program-title-id',
    name: 'Head of Program',
    scope: TitleScope.program,
  })
  const assignment = new LecturerTitle({
    id: 'assignment-id',
    lecturerId: lecturer.id,
    titleId: programTitle.id,
    facultyId: null,
    programId: 'program-id',
    startDate: '2026-01-01',
    endDate: '2027-01-01',
  })

  let lecturerTitleRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let getLecturerByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateLecturerTitleUseCase: UpdateLecturerTitleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerTitleRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(assignment)),
            update: vi.fn().mockResolvedValue(AppResult.success(assignment)),
          },
        },
        {
          provide: GetLecturerByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: GetTitleByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(programTitle)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        UpdateLecturerTitleUseCase,
      ],
    }).compile()

    lecturerTitleRepository = moduleRef.get(LecturerTitleRepository)
    getLecturerByIdUseCase = moduleRef.get(GetLecturerByIdUseCase)
    getTitleByIdUseCase = moduleRef.get(GetTitleByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    updateLecturerTitleUseCase = moduleRef.get(UpdateLecturerTitleUseCase)
  })

  it('should update program-scoped assignment and bypass getById and scope check for admin', async () => {
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      actor: adminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(lecturerTitleRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerTitleRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(assignment))
  })

  it('should propagate NotFoundException for non-admin when assignment does not exist', async () => {
    const notFound = new NotFoundException('Jabatan dosen tidak ditemukan.')
    vi.spyOn(lecturerTitleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateLecturerTitleParams({
      id: 'missing-id',
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: facultyAdminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should check existing scope once with allowProgramAdmin=false when non-admin keeps same scope', async () => {
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-02-01',
      actor: facultyAdminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: null,
        programId: 'program-id',
        allowProgramAdmin: false,
      }),
    )
    expect(lecturerTitleRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(assignment))
  })

  it('should fail with ForbiddenException before validating assignment when existing record is out of scope', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: facultyAdminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(getLecturerByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should check both existing and target scopes when non-admin changes org unit scope', async () => {
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'other-program-in-faculty-id',
      startDate: '2026-01-01',
      actor: facultyAdminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      1,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: null,
        programId: 'program-id',
        allowProgramAdmin: false,
      }),
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
      2,
      new CheckScopeAccessParams({
        actor: facultyAdminActor,
        facultyId: null,
        programId: 'other-program-in-faculty-id',
        allowProgramAdmin: false,
      }),
    )
    expect(lecturerTitleRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(assignment))
  })

  it('should fail with ForbiddenException when target scope is out of scope on move', async () => {
    const forbidden = new ForbiddenException()
    vi.spyOn(checkScopeAccessUseCase, 'execute')
      .mockResolvedValueOnce(AppResult.success(null))
      .mockResolvedValueOnce(AppResult.failed(forbidden))
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'other-faculty-program-id',
      startDate: '2026-01-01',
      actor: facultyAdminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledTimes(2)
    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should fail with InvalidRequestException when endDate is earlier than startDate', async () => {
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-06-01',
      endDate: '2026-01-01',
      actor: adminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'endDate',
            value: '2026-01-01',
            constraints: ['endDate must not be earlier than startDate'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when program-scoped title receives facultyId', async () => {
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      facultyId: 'faculty-id',
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: adminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'facultyId',
            value: 'faculty-id',
            constraints: ['facultyId must be null for program-scoped title'],
          }),
        ]),
      ),
    )
  })

  it('should propagate NotFoundException when lecturer or title is missing', async () => {
    const notFound = new NotFoundException('missing')
    vi.spyOn(getLecturerByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: 'missing',
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: adminActor,
    })

    expect(await updateLecturerTitleUseCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    vi.spyOn(getTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await updateLecturerTitleUseCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )
  })

  it('should fail with InvalidRequestException when lecturer is a guest lecturer', async () => {
    const guestLecturer = new Lecturer({
      type: LecturerType.guest,
      id: 'guest-lecturer-id',
      name: 'Tamu',
      displayName: 'Dr. Tamu',
      programId: null,
      employmentStatus: null,
      rankId: null,
      functionalTitleId: null,
      academicDegree: AcademicDegree.doctorate,
    })
    vi.spyOn(getLecturerByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(guestLecturer),
    )
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: guestLecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: adminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(lecturerTitleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'lecturerId',
            value: guestLecturer.id,
            constraints: ['guest lecturer cannot hold a structural title'],
          }),
        ]),
      ),
    )
  })

  it('should propagate repository failure', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerTitleRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new UpdateLecturerTitleParams({
      id: assignment.id,
      lecturerId: lecturer.id,
      titleId: programTitle.id,
      programId: 'program-id',
      startDate: '2026-01-01',
      actor: adminActor,
    })

    const result = await updateLecturerTitleUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
