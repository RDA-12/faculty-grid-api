import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import {
  Course,
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
} from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import {
  DeleteCourseOfferingScheduleParams,
  DeleteCourseOfferingScheduleUseCase,
} from './delete-course-offering-schedule.use-case.js'

describe('DeleteCourseOfferingScheduleUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-1',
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
  const schedule = new CourseOfferingSchedule({
    id: 'schedule-id',
    courseOffering: new CourseOfferingScheduleOffering({
      id: 'offering-id',
      name: 'A1',
      courseId: course.id,
      courseName: course.name,
    }),
    weekNumber: 1,
    date: '2026-09-07',
    startTime: '08:00',
    endTime: '10:00',
    lecturer: new CourseOfferingScheduleLecturer({
      id: 'lecturer-id',
      displayName: 'Dr. Budi',
    }),
    room: null,
  })

  let scheduleRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let useCase: DeleteCourseOfferingScheduleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(schedule)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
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
        DeleteCourseOfferingScheduleUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    useCase = moduleRef.get(DeleteCourseOfferingScheduleUseCase)
  })

  it('should delete course offering schedule by id without checking scope for global admin', async () => {
    const result = await useCase.execute(
      new DeleteCourseOfferingScheduleParams({
        id: 'schedule-id',
        actor: adminActor,
      }),
    )

    expect(scheduleRepository.getById).not.toHaveBeenCalled()
    expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(scheduleRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'schedule-id',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed when repository fails', async () => {
    const e = AppException.test()
    vi.spyOn(scheduleRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await useCase.execute(
      new DeleteCourseOfferingScheduleParams({
        id: 'schedule-id',
        actor: adminActor,
      }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should delete schedule when in scope', async () => {
      const result = await useCase.execute(
        new DeleteCourseOfferingScheduleParams({
          id: 'schedule-id',
          actor: programAdminActor,
        }),
      )

      expect(scheduleRepository.getById).toHaveBeenCalledExactlyOnceWith(
        'schedule-id',
      )
      expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        course.id,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: programAdminActor,
          programId: course.programId,
        }),
      )
      expect(scheduleRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
        'schedule-id',
      )
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return success idempotently when schedule is not found', async () => {
      scheduleRepository.getById.mockResolvedValueOnce(
        AppResult.failed(
          new NotFoundException('Jadwal kelas mata kuliah tidak ditemukan.'),
        ),
      )

      const result = await useCase.execute(
        new DeleteCourseOfferingScheduleParams({
          id: 'missing-id',
          actor: programAdminActor,
        }),
      )

      expect(result).toStrictEqual(AppResult.success(null))
      expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(scheduleRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should propagate errors from getById or getCourseById and return ForbiddenException when out of scope', async () => {
      const e = AppException.test()
      scheduleRepository.getById.mockResolvedValueOnce(AppResult.failed(e))
      expect(
        await useCase.execute(
          new DeleteCourseOfferingScheduleParams({
            id: 'schedule-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(e))

      getCourseByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))
      expect(
        await useCase.execute(
          new DeleteCourseOfferingScheduleParams({
            id: 'schedule-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(e))

      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )
      expect(
        await useCase.execute(
          new DeleteCourseOfferingScheduleParams({
            id: 'schedule-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(forbidden))

      expect(scheduleRepository.deleteById).not.toHaveBeenCalled()
    })
  })
})
