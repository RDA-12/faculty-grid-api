import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import { DeleteCourseOfferingUseCase } from './delete-course-offering.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('DeleteCourseOfferingUseCase', () => {
  let courseOfferingRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteCourseOfferingUseCase: DeleteCourseOfferingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteCourseOfferingUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    deleteCourseOfferingUseCase = moduleRef.get(DeleteCourseOfferingUseCase)
  })

  it('should call CourseOfferingRepository.deleteById once', async () => {
    await deleteCourseOfferingUseCase.execute('offering-id')

    expect(courseOfferingRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'offering-id',
    )
  })

  it('should return success with null when CourseOfferingRepository.deleteById succeeds', async () => {
    const result = await deleteCourseOfferingUseCase.execute('offering-id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when CourseOfferingRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteCourseOfferingUseCase.execute('offering-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
