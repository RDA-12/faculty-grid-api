import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import { GetCohortsParams, GetCohortsUseCase } from './get-cohorts.use-case.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('GetCohortsUseCase', () => {
  const cohort = new Cohort({
    id: 'id',
    name: 'Angkatan 2024',
    entryYear: 2024,
    status: CohortStatus.active,
  })
  const paginatedResult = new PaginatedResult({
    data: [cohort],
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })
  let cohortRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getCohortsUseCase: GetCohortsUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CohortRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        GetCohortsUseCase,
      ],
    }).compile()

    cohortRepository = moduleRef.get(CohortRepository)
    getCohortsUseCase = moduleRef.get(GetCohortsUseCase)
  })

  it('should call CohortRepository.getAll once with params', async () => {
    const params = new GetCohortsParams({
      page: 2,
      pageSize: 5,
      entryYear: 2024,
      status: CohortStatus.active,
      search: '2024',
    })

    await getCohortsUseCase.execute(params)

    expect(cohortRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should call CohortRepository.getAll once with undefined when omitted', async () => {
    await getCohortsUseCase.execute()

    expect(cohortRepository.getAll).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('should return success with paginated cohorts when CohortRepository.getAll succeeds', async () => {
    const result = await getCohortsUseCase.execute(new GetCohortsParams({}))

    expect(result).toStrictEqual(AppResult.success(paginatedResult))
  })

  it('should return failed with exception when CohortRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(cohortRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getCohortsUseCase.execute(new GetCohortsParams({}))

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
