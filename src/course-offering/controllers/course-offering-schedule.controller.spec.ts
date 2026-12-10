import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleController } from './course-offering-schedule.controller.js'
import {
  CourseOfferingScheduleOut,
  CourseOfferingSchedulesQuery,
  CreateCourseOfferingScheduleDTO,
  UpdateCourseOfferingScheduleDTO,
} from './course-offering-schedule.dto.js'
import {
  CreateCourseOfferingScheduleParams,
  CreateCourseOfferingScheduleUseCase,
} from '../use-cases/create-course-offering-schedule.use-case.js'
import {
  GetCourseOfferingSchedulesParams,
  GetCourseOfferingSchedulesUseCase,
} from '../use-cases/get-course-offering-schedules.use-case.js'
import { GetCourseOfferingScheduleByIdUseCase } from '../use-cases/get-course-offering-schedule-by-id.use-case.js'
import {
  UpdateCourseOfferingScheduleParams,
  UpdateCourseOfferingScheduleUseCase,
} from '../use-cases/update-course-offering-schedule.use-case.js'
import {
  DeleteCourseOfferingScheduleParams,
  DeleteCourseOfferingScheduleUseCase,
} from '../use-cases/delete-course-offering-schedule.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('CourseOfferingScheduleController', () => {
  const user = new AuthzUser({
    id: 'user-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [new UserRole({ role: Role.admin })],
  })
  const schedule = new CourseOfferingSchedule({
    id: 'schedule-id',
    courseOffering: new CourseOfferingScheduleOffering({
      id: 'offering-id',
      name: 'A1',
      courseId: 'course-id',
      courseName: 'Algorithms',
    }),
    weekNumber: 1,
    date: '2026-09-07',
    startTime: '08:00',
    endTime: '10:00',
    lecturer: new CourseOfferingScheduleLecturer({
      id: 'lecturer-id',
      displayName: 'Dr. Budi Santoso',
    }),
    room: new CourseOfferingScheduleRoom({
      id: 'room-id',
      name: 'R101',
    }),
  })
  const paginatedResult = new PaginatedResult({
    data: [schedule],
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })
  const scheduleOut =
    CourseOfferingScheduleOut.fromCourseOfferingSchedule(schedule)

  let createUseCase: { execute: ReturnType<typeof vi.fn> }
  let getAllUseCase: { execute: ReturnType<typeof vi.fn> }
  let getByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteUseCase: { execute: ReturnType<typeof vi.fn> }
  let controller: CourseOfferingScheduleController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CourseOfferingScheduleController],
      providers: [
        {
          provide: CreateCourseOfferingScheduleUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(schedule)),
          },
        },
        {
          provide: GetCourseOfferingSchedulesUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetCourseOfferingScheduleByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(schedule)),
          },
        },
        {
          provide: UpdateCourseOfferingScheduleUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(schedule)),
          },
        },
        {
          provide: DeleteCourseOfferingScheduleUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: ConfigService,
          useValue: {},
        },
      ],
    }).compile()

    createUseCase = moduleRef.get(CreateCourseOfferingScheduleUseCase)
    getAllUseCase = moduleRef.get(GetCourseOfferingSchedulesUseCase)
    getByIdUseCase = moduleRef.get(GetCourseOfferingScheduleByIdUseCase)
    updateUseCase = moduleRef.get(UpdateCourseOfferingScheduleUseCase)
    deleteUseCase = moduleRef.get(DeleteCourseOfferingScheduleUseCase)

    controller = moduleRef.get(CourseOfferingScheduleController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createCourseOfferingSchedule', () => {
    it('should return CourseOfferingScheduleOut when created successfully', async () => {
      const body = new CreateCourseOfferingScheduleDTO({
        courseOfferingId: schedule.courseOffering.id,
        weekNumber: schedule.weekNumber,
        date: schedule.date,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        lecturerId: schedule.lecturer.id,
        roomId: schedule.room!.id,
      })

      const result = await controller.createCourseOfferingSchedule(user, body)

      expect(createUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CreateCourseOfferingScheduleParams({
          courseOfferingId: body.courseOfferingId,
          weekNumber: body.weekNumber,
          date: body.date,
          startTime: body.startTime,
          endTime: body.endTime,
          lecturerId: body.lecturerId,
          roomId: body.roomId,
          createdBy: user.id,
          actor: user,
        }),
      )
      expect(result).toStrictEqual(AppResult.success(scheduleOut))
    })

    it('should normalize undefined roomId to null', async () => {
      const onlineSchedule = new CourseOfferingSchedule({
        id: schedule.id,
        courseOffering: schedule.courseOffering,
        weekNumber: schedule.weekNumber,
        date: schedule.date,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        lecturer: schedule.lecturer,
        room: null,
      })
      vi.spyOn(createUseCase, 'execute').mockResolvedValueOnce(
        AppResult.success(onlineSchedule),
      )
      const body = new CreateCourseOfferingScheduleDTO({
        courseOfferingId: schedule.courseOffering.id,
        weekNumber: schedule.weekNumber,
        date: schedule.date,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        lecturerId: schedule.lecturer.id,
      })

      const result = await controller.createCourseOfferingSchedule(user, body)

      expect(createUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CreateCourseOfferingScheduleParams({
          courseOfferingId: body.courseOfferingId,
          weekNumber: body.weekNumber,
          date: body.date,
          startTime: body.startTime,
          endTime: body.endTime,
          lecturerId: body.lecturerId,
          roomId: null,
          createdBy: user.id,
          actor: user,
        }),
      )
      expect(result).toStrictEqual(
        AppResult.success(
          CourseOfferingScheduleOut.fromCourseOfferingSchedule(onlineSchedule),
        ),
      )
    })

    it('should return failed when CreateCourseOfferingScheduleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await controller.createCourseOfferingSchedule(
        user,
        new CreateCourseOfferingScheduleDTO({
          courseOfferingId: schedule.courseOffering.id,
          weekNumber: schedule.weekNumber,
          date: schedule.date,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
          lecturerId: schedule.lecturer.id,
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCourseOfferingSchedules', () => {
    it('should return paginated CourseOfferingScheduleOut', async () => {
      const query = new CourseOfferingSchedulesQuery({
        page: 1,
        pageSize: 10,
        courseOfferingId: schedule.courseOffering.id,
        search: 'Algorithms',
      })

      const result = await controller.getCourseOfferingSchedules(user, query)

      expect(getAllUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCourseOfferingSchedulesParams(query),
      )
      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [scheduleOut],
            pagination: paginatedResult.pagination,
          }),
        ),
      )
    })

    it('should handle omitted query', async () => {
      await controller.getCourseOfferingSchedules(user)

      expect(getAllUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCourseOfferingSchedulesParams({}),
      )
    })

    it('should return failed when GetCourseOfferingSchedulesUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getAllUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await controller.getCourseOfferingSchedules(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCourseOfferingScheduleById', () => {
    it('should return CourseOfferingScheduleOut when found', async () => {
      const result = await controller.getCourseOfferingScheduleById(
        user,
        schedule.id,
      )

      expect(getByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        schedule.id,
      )
      expect(result).toStrictEqual(AppResult.success(scheduleOut))
    })

    it('should return failed when GetCourseOfferingScheduleByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await controller.getCourseOfferingScheduleById(
        user,
        schedule.id,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateCourseOfferingSchedule', () => {
    it('should return CourseOfferingScheduleOut when updated successfully', async () => {
      const body = new UpdateCourseOfferingScheduleDTO({
        date: '2026-09-14',
        startTime: '09:00',
        endTime: '11:00',
        lecturerId: 'lecturer-2',
        roomId: null,
      })

      const result = await controller.updateCourseOfferingSchedule(
        user,
        schedule.id,
        body,
      )

      expect(updateUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new UpdateCourseOfferingScheduleParams({
          id: schedule.id,
          date: body.date,
          startTime: body.startTime,
          endTime: body.endTime,
          lecturerId: body.lecturerId,
          roomId: null,
          actor: user,
        }),
      )
      expect(result).toStrictEqual(AppResult.success(scheduleOut))
    })

    it('should return failed when UpdateCourseOfferingScheduleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await controller.updateCourseOfferingSchedule(
        user,
        schedule.id,
        new UpdateCourseOfferingScheduleDTO({
          date: '2026-09-14',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: 'lecturer-2',
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteCourseOfferingSchedule', () => {
    it('should return undefined when deleted successfully', async () => {
      const result = await controller.deleteCourseOfferingSchedule(
        user,
        schedule.id,
      )

      expect(deleteUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new DeleteCourseOfferingScheduleParams({
          id: schedule.id,
          actor: user,
        }),
      )
      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteCourseOfferingScheduleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await controller.deleteCourseOfferingSchedule(
        user,
        schedule.id,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
