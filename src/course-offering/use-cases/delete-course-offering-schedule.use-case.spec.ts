import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { CourseOfferingScheduleRepository } from '../repositories/course-offering-schedule.repository.js'
import { DeleteCourseOfferingScheduleUseCase } from './delete-course-offering-schedule.use-case.js'

describe('DeleteCourseOfferingScheduleUseCase', () => {
  let scheduleRepository: { deleteById: ReturnType<typeof vi.fn> }
  let useCase: DeleteCourseOfferingScheduleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingScheduleRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteCourseOfferingScheduleUseCase,
      ],
    }).compile()

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
    useCase = moduleRef.get(DeleteCourseOfferingScheduleUseCase)
  })

  it('should delete course offering schedule by id', async () => {
    const result = await useCase.execute('schedule-id')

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

    const result = await useCase.execute('schedule-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
