import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import {
  GetCourseOfferingsParams,
  GetCourseOfferingsUseCase,
} from './get-course-offerings.use-case.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('GetCourseOfferingsUseCase', () => {
  const courseOffering = new CourseOffering({
    id: 'offering-id',
    termId: 'term-id',
    course: new CourseOfferingCourse({
      id: 'course-id',
      name: 'Algorithms',
    }),
    name: 'A1',
  })
  const paginatedResult = new PaginatedResult({
    data: [courseOffering],
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })
  let courseOfferingRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getCourseOfferingsUseCase: GetCourseOfferingsUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        GetCourseOfferingsUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getCourseOfferingsUseCase = moduleRef.get(GetCourseOfferingsUseCase)
  })

  it('should call CourseOfferingRepository.getAll once with params', async () => {
    const params = new GetCourseOfferingsParams({
      page: 2,
      pageSize: 5,
      termId: 'term-id',
      courseId: 'course-id',
      search: 'A1',
    })

    await getCourseOfferingsUseCase.execute(params)

    expect(courseOfferingRepository.getAll).toHaveBeenCalledExactlyOnceWith(
      params,
    )
  })

  it('should call CourseOfferingRepository.getAll once with undefined when omitted', async () => {
    await getCourseOfferingsUseCase.execute()

    expect(courseOfferingRepository.getAll).toHaveBeenCalledExactlyOnceWith(
      undefined,
    )
  })

  it('should return success with paginated course offerings when CourseOfferingRepository.getAll succeeds', async () => {
    const result = await getCourseOfferingsUseCase.execute(
      new GetCourseOfferingsParams({}),
    )

    expect(result).toStrictEqual(AppResult.success(paginatedResult))
  })

  it('should return failed with exception when CourseOfferingRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getCourseOfferingsUseCase.execute(
      new GetCourseOfferingsParams({}),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
