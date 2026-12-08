import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import {
  GetFunctionalTitlesParams,
  GetFunctionalTitlesUseCase,
} from './get-functional-titles.use-case.js'

describe('GetFunctionalTitlesUseCase', () => {
  const functionalTitles = Array.from({ length: 5 }, (_, index) => {
    return new FunctionalTitle({
      id: `${index}`,
      name: `Functional Title ${index}`,
    })
  })
  const paginated = new PaginatedResult({
    data: functionalTitles,
    pagination: new PaginationResult({
      page: 1,
      pageSize: 10,
      total: 5,
    }),
  })
  let functionalTitleRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getFunctionalTitlesUseCase: GetFunctionalTitlesUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: FunctionalTitleRepository,
          useValue: {
            getAll: vi.fn().mockResolvedValue(AppResult.success(paginated)),
          },
        },
        GetFunctionalTitlesUseCase,
      ],
    }).compile()

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
    getFunctionalTitlesUseCase = moduleRef.get(GetFunctionalTitlesUseCase)
  })

  it('should call FunctionalTitleRepository.getAll once', async () => {
    const params = new Pagination({})
    await getFunctionalTitlesUseCase.execute(params)

    expect(functionalTitleRepository.getAll).toHaveBeenCalledExactlyOnceWith(
      params,
    )
  })

  it('should call FunctionalTitleRepository.getAll once with search filter', async () => {
    const params = new GetFunctionalTitlesParams({ search: 'Lektor' })
    await getFunctionalTitlesUseCase.execute(params)

    expect(functionalTitleRepository.getAll).toHaveBeenCalledExactlyOnceWith(
      params,
    )
  })

  it('should return success with functional titles when FunctionalTitleRepository.getAll succeeds', async () => {
    const result = await getFunctionalTitlesUseCase.execute()

    expect(result).toStrictEqual(AppResult.success(paginated))
  })

  it('should return failed with exception when FunctionalTitleRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(functionalTitleRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getFunctionalTitlesUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
