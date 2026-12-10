import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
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
  Term,
  TermStatus,
} from '../../academic-calendar/entities/term.entity.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import {
  Lecturer,
  LecturerType,
} from '../../lecturer/entities/lecturer.entity.js'
import { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import { Room, RoomType } from '../../facility/entities/room.entity.js'
import { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'
import {
  Course,
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import { GetCourseOfferingByIdUseCase } from './get-course-offering-by-id.use-case.js'
import {
  CreateCourseOfferingScheduleParams,
  CreateCourseOfferingScheduleUseCase,
} from './create-course-offering-schedule.use-case.js'

describe('CreateCourseOfferingScheduleUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'createdBy',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const programAdminActor = new AuthzUser({
    id: 'prog-admin-1',
    name: 'Program Admin',
    email: 'prog@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })

  const baseArgs = {
    courseOfferingId: 'offering-id',
    weekNumber: 1,
    date: '2026-09-07',
    startTime: '08:00',
    endTime: '10:00',
    lecturerId: 'lecturer-id',
    roomId: 'room-id' as string | null,
    createdBy: 'createdBy',
  }
  const params = new CreateCourseOfferingScheduleParams({
    ...baseArgs,
    actor: adminActor,
  })

  const course = new Course({
    id: 'course-id',
    code: 'CS101',
    name: 'Algorithms',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'program-id',
  })
  const offering = new CourseOffering({
    id: params.courseOfferingId,
    termId: 'term-id',
    course: new CourseOfferingCourse({
      id: course.id,
      name: course.name,
    }),
    name: 'A1',
  })
  const activeTerm = new Term({
    id: offering.termId,
    academicYearId: 'year-id',
    name: 'Odd Semester',
    startDate: '2026-08-15',
    endDate: '2026-12-20',
    status: TermStatus.active,
  })
  const archivedTerm = new Term({
    id: offering.termId,
    academicYearId: 'year-id',
    name: 'Old Semester',
    startDate: '2025-08-15',
    endDate: '2025-12-20',
    status: TermStatus.archived,
  })
  const lecturer = new Lecturer({
    type: LecturerType.internal,
    id: params.lecturerId,
    name: 'Budi',
    displayName: 'Dr. Budi',
    programId: 'other-program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: 'rank-id',
    functionalTitleId: null,
    academicDegree: AcademicDegree.doctorate,
  })
  const room = new Room({
    id: params.roomId!,
    buildingId: 'building-id',
    name: 'R101',
    type: RoomType.classroom,
  })
  const schedule = new CourseOfferingSchedule({
    id: 'schedule-id',
    courseOffering: new CourseOfferingScheduleOffering({
      id: params.courseOfferingId,
      name: offering.name,
      courseId: offering.course.id,
      courseName: offering.course.name,
    }),
    weekNumber: params.weekNumber,
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    lecturer: new CourseOfferingScheduleLecturer({
      id: params.lecturerId,
      displayName: lecturer.displayName,
    }),
    room: new CourseOfferingScheduleRoom({
      id: params.roomId!,
      name: room.name,
    }),
  })

  let scheduleRepository: { save: ReturnType<typeof vi.fn> }
  let getCourseOfferingByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getTermByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getLecturerByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRoomByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let useCase: CreateCourseOfferingScheduleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(schedule)),
          },
        },
        {
          provide: GetCourseOfferingByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(offering)),
          },
        },
        {
          provide: GetTermByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(activeTerm)),
          },
        },
        {
          provide: GetLecturerByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: GetRoomByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: GetCourseByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(course)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        CreateCourseOfferingScheduleUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    getCourseOfferingByIdUseCase = moduleRef.get(GetCourseOfferingByIdUseCase)
    getTermByIdUseCase = moduleRef.get(GetTermByIdUseCase)
    getLecturerByIdUseCase = moduleRef.get(GetLecturerByIdUseCase)
    getRoomByIdUseCase = moduleRef.get(GetRoomByIdUseCase)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    useCase = moduleRef.get(CreateCourseOfferingScheduleUseCase)
  })

  it('should validate all references and save schedule without scope check for global admin', async () => {
    const result = await useCase.execute(params)

    expect(
      getCourseOfferingByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith(params.courseOfferingId)
    expect(getTermByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      offering.termId,
    )
    expect(getLecturerByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.lecturerId,
    )
    expect(getRoomByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.roomId,
    )
    expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(scheduleRepository.save).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(schedule))
  })

  it('should skip room lookup when roomId is null', async () => {
    const onlineParams = new CreateCourseOfferingScheduleParams({
      ...baseArgs,
      roomId: null,
      actor: adminActor,
    })

    await useCase.execute(onlineParams)

    expect(getRoomByIdUseCase.execute).not.toHaveBeenCalled()
    expect(scheduleRepository.save).toHaveBeenCalledExactlyOnceWith(
      onlineParams,
    )
  })

  it('should fail with ConflictException when term is archived', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(archivedTerm),
    )

    const result = await useCase.execute(params)

    expect(scheduleRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException(
          'Tidak dapat mengatur jadwal kelas mata kuliah pada semester yang sudah diarsipkan.',
        ),
      ),
    )
  })

  it('should fail with InvalidRequestException when date is outside term range', async () => {
    const outOfRange = new CreateCourseOfferingScheduleParams({
      ...baseArgs,
      date: '2026-08-01',
      actor: adminActor,
    })

    const result = await useCase.execute(outOfRange)

    expect(scheduleRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'date',
            value: '2026-08-01',
            constraints: [
              `date must be within term range (${activeTerm.startDate} to ${activeTerm.endDate})`,
            ],
          }),
        ]),
      ),
    )
  })

  it('should propagate NotFoundException when offering, term, lecturer, or room is missing', async () => {
    const notFound = new NotFoundException('missing')

    vi.spyOn(getCourseOfferingByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await useCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await useCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    vi.spyOn(getLecturerByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await useCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    vi.spyOn(getRoomByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await useCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    expect(scheduleRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed when CourseOfferingScheduleRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(scheduleRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await useCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should check offering course programId scope and save schedule when allowed', async () => {
      const scopedParams = new CreateCourseOfferingScheduleParams({
        ...baseArgs,
        actor: programAdminActor,
      })

      const result = await useCase.execute(scopedParams)

      expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        offering.course.id,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: programAdminActor,
          programId: course.programId,
        }),
      )
      expect(scheduleRepository.save).toHaveBeenCalledExactlyOnceWith(
        scopedParams,
      )
      expect(result).toStrictEqual(AppResult.success(schedule))
    })

    it('should propagate error from GetCourseByIdUseCase and ForbiddenException from CheckScopeAccessUseCase', async () => {
      const scopedParams = new CreateCourseOfferingScheduleParams({
        ...baseArgs,
        actor: programAdminActor,
      })

      const e = AppException.test()
      getCourseByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))
      expect(await useCase.execute(scopedParams)).toStrictEqual(
        AppResult.failed(e),
      )

      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )
      expect(await useCase.execute(scopedParams)).toStrictEqual(
        AppResult.failed(forbidden),
      )
      expect(scheduleRepository.save).not.toHaveBeenCalled()
    })
  })
})
