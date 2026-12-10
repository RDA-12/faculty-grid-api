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
  UpdateCourseOfferingScheduleParams,
  UpdateCourseOfferingScheduleUseCase,
} from './update-course-offering-schedule.use-case.js'

describe('UpdateCourseOfferingScheduleUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdminActor = new AuthzUser({
    id: 'fac-admin-1',
    name: 'Faculty Admin',
    email: 'fac@university.ac.id',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
  })
  const baseArgs = {
    id: 'schedule-id',
    date: '2026-09-14',
    startTime: '08:00',
    endTime: '10:00',
    lecturerId: 'lecturer-id',
    roomId: 'room-id' as string | null,
  }
  const params = new UpdateCourseOfferingScheduleParams({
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
  const existing = new CourseOfferingSchedule({
    id: params.id,
    courseOffering: new CourseOfferingScheduleOffering({
      id: 'offering-id',
      name: 'A1',
      courseId: course.id,
      courseName: course.name,
    }),
    weekNumber: 2,
    date: '2026-09-14',
    startTime: '08:00',
    endTime: '10:00',
    lecturer: new CourseOfferingScheduleLecturer({
      id: 'lecturer-id',
      displayName: 'Dr. Budi',
    }),
    room: new CourseOfferingScheduleRoom({
      id: 'room-id',
      name: 'R101',
    }),
  })
  const offering = new CourseOffering({
    id: existing.courseOffering.id,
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

  let scheduleRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let getCourseOfferingByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getTermByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getLecturerByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRoomByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let useCase: UpdateCourseOfferingScheduleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(existing)),
            update: vi.fn().mockResolvedValue(AppResult.success(existing)),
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
        UpdateCourseOfferingScheduleUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    getCourseOfferingByIdUseCase = moduleRef.get(GetCourseOfferingByIdUseCase)
    getTermByIdUseCase = moduleRef.get(GetTermByIdUseCase)
    getLecturerByIdUseCase = moduleRef.get(GetLecturerByIdUseCase)
    getRoomByIdUseCase = moduleRef.get(GetRoomByIdUseCase)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    useCase = moduleRef.get(UpdateCourseOfferingScheduleUseCase)
  })

  it('should load existing schedule, validate references, and update without scope check for global admin', async () => {
    const result = await useCase.execute(params)

    expect(scheduleRepository.getById).toHaveBeenCalledExactlyOnceWith(
      params.id,
    )
    expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(
      getCourseOfferingByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith(existing.courseOffering.id)
    expect(getTermByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      offering.termId,
    )
    expect(getLecturerByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.lecturerId,
    )
    expect(getRoomByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.roomId,
    )
    expect(scheduleRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(existing))
  })

  it('should fail with NotFoundException when existing schedule is not found', async () => {
    const notFound = new NotFoundException('not found')
    vi.spyOn(scheduleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await useCase.execute(params)

    expect(getCourseOfferingByIdUseCase.execute).not.toHaveBeenCalled()
    expect(scheduleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should skip room lookup when roomId is null', async () => {
    const onlineParams = new UpdateCourseOfferingScheduleParams({
      ...baseArgs,
      roomId: null,
      actor: adminActor,
    })

    await useCase.execute(onlineParams)

    expect(getRoomByIdUseCase.execute).not.toHaveBeenCalled()
    expect(scheduleRepository.update).toHaveBeenCalledExactlyOnceWith(
      onlineParams,
    )
  })

  it('should fail with ConflictException when term is archived', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(archivedTerm),
    )

    const result = await useCase.execute(params)

    expect(scheduleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException(
          'Tidak dapat mengatur jadwal kelas mata kuliah pada semester yang sudah diarsipkan.',
        ),
      ),
    )
  })

  it('should fail with InvalidRequestException when date is outside term range', async () => {
    const outOfRange = new UpdateCourseOfferingScheduleParams({
      ...baseArgs,
      date: '2027-01-01',
      actor: adminActor,
    })

    const result = await useCase.execute(outOfRange)

    expect(scheduleRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'date',
            value: '2027-01-01',
            constraints: [
              `date must be within term range (${activeTerm.startDate} to ${activeTerm.endDate})`,
            ],
          }),
        ]),
      ),
    )
  })

  it('should return failed when CourseOfferingScheduleRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(scheduleRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await useCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should check course programId scope and update schedule when allowed', async () => {
      const scopedParams = new UpdateCourseOfferingScheduleParams({
        ...baseArgs,
        actor: facultyAdminActor,
      })

      const result = await useCase.execute(scopedParams)

      expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        existing.courseOffering.courseId,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: course.programId,
        }),
      )
      expect(scheduleRepository.update).toHaveBeenCalledExactlyOnceWith(
        scopedParams,
      )
      expect(result).toStrictEqual(AppResult.success(existing))
    })

    it('should propagate error from GetCourseByIdUseCase and ForbiddenException from CheckScopeAccessUseCase without updating', async () => {
      const scopedParams = new UpdateCourseOfferingScheduleParams({
        ...baseArgs,
        actor: facultyAdminActor,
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

      expect(getCourseOfferingByIdUseCase.execute).not.toHaveBeenCalled()
      expect(scheduleRepository.update).not.toHaveBeenCalled()
    })
  })
})
