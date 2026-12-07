import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import {
  GetCourseOfferingSchedulesParams,
  GetCourseOfferingSchedulesUseCase,
} from './get-course-offering-schedules.use-case.js'

describe('GetCourseOfferingSchedulesUseCase', () => {
  const schedules = [
    new CourseOfferingSchedule({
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
    }),
  ]
  const paginatedResult = new PaginatedResult({
    data: schedules,
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })

  let scheduleRepository: { getAll: ReturnType<typeof vi.fn> }
  let useCase: GetCourseOfferingSchedulesUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        GetCourseOfferingSchedulesUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    useCase = moduleRef.get(GetCourseOfferingSchedulesUseCase)
  })

  it('should return paginated schedules', async () => {
    const params = new GetCourseOfferingSchedulesParams({
      courseOfferingId: 'offering-id',
      search: 'Algorithms',
    })
    const result = await useCase.execute(params)

    expect(scheduleRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(paginatedResult))
  })

  it('should return failed when repository fails', async () => {
    const e = AppException.test()
    vi.spyOn(scheduleRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await useCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
