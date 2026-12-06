import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { CourseOfferingSchedule } from '../entities/course-offering-schedule.entity.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import { GetCourseOfferingScheduleByIdUseCase } from './get-course-offering-schedule-by-id.use-case.js'

describe('GetCourseOfferingScheduleByIdUseCase', () => {
  const schedule = new CourseOfferingSchedule({
    id: 'schedule-id',
    courseOfferingId: 'offering-id',
    weekNumber: 1,
    date: '2026-09-07',
    startTime: '08:00',
    endTime: '10:00',
    lecturerId: 'lecturer-id',
    roomId: 'room-id',
  })

  let scheduleRepository: { getById: ReturnType<typeof vi.fn> }
  let useCase: GetCourseOfferingScheduleByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(schedule)),
          },
        },
        GetCourseOfferingScheduleByIdUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    useCase = moduleRef.get(GetCourseOfferingScheduleByIdUseCase)
  })

  it('should return schedule by id', async () => {
    const result = await useCase.execute(schedule.id)

    expect(scheduleRepository.getById).toHaveBeenCalledExactlyOnceWith(
      schedule.id,
    )
    expect(result).toStrictEqual(AppResult.success(schedule))
  })

  it('should return failed when repository fails', async () => {
    const e = AppException.test()
    vi.spyOn(scheduleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await useCase.execute(schedule.id)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
