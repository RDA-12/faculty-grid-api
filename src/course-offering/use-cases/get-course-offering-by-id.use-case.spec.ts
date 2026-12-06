import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import { GetCourseOfferingByIdUseCase } from './get-course-offering-by-id.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('GetCourseOfferingByIdUseCase', () => {
  const courseOffering = new CourseOffering({
    id: 'offering-id',
    termId: 'term-id',
    course: new CourseOfferingCourse({
      id: 'course-id',
      name: 'Algorithms',
    }),
    name: 'A1',
  })
  let courseOfferingRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getCourseOfferingByIdUseCase: GetCourseOfferingByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
          },
        },
        GetCourseOfferingByIdUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getCourseOfferingByIdUseCase = moduleRef.get(GetCourseOfferingByIdUseCase)
  })

  it('should call CourseOfferingRepository.getById once', async () => {
    await getCourseOfferingByIdUseCase.execute('offering-id')

    expect(courseOfferingRepository.getById).toHaveBeenCalledExactlyOnceWith(
      'offering-id',
    )
  })

  it('should return success with course offering when CourseOfferingRepository.getById succeeds', async () => {
    const result = await getCourseOfferingByIdUseCase.execute('offering-id')

    expect(result).toStrictEqual(AppResult.success(courseOffering))
  })

  it('should return failed with exception when CourseOfferingRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getCourseOfferingByIdUseCase.execute('offering-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
