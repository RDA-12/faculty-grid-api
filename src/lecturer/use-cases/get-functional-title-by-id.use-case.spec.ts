import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import { GetFunctionalTitleByIdUseCase } from './get-functional-title-by-id.use-case.js'

describe('GetFunctionalTitleByIdUseCase', () => {
  const functionalTitle = new FunctionalTitle({
    id: 'id',
    name: 'Lektor',
  })
  let functionalTitleRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: FunctionalTitleRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        GetFunctionalTitleByIdUseCase,
      ],
    }).compile()

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
  })

  it('should call FunctionalTitleRepository.getById once', async () => {
    await getFunctionalTitleByIdUseCase.execute('id')

    expect(functionalTitleRepository.getById).toHaveBeenCalledExactlyOnceWith(
      'id',
    )
  })

  it('should return success with functional title when FunctionalTitleRepository.getById succeeds', async () => {
    const result = await getFunctionalTitleByIdUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.success(functionalTitle))
  })

  it('should return failed with exception when FunctionalTitleRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(functionalTitleRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getFunctionalTitleByIdUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
