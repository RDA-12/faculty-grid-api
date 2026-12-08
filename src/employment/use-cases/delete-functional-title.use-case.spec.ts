import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import { DeleteFunctionalTitleUseCase } from './delete-functional-title.use-case.js'

describe('DeleteFunctionalTitleUseCase', () => {
  let functionalTitleRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteFunctionalTitleUseCase: DeleteFunctionalTitleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: FunctionalTitleRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteFunctionalTitleUseCase,
      ],
    }).compile()

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
    deleteFunctionalTitleUseCase = moduleRef.get(DeleteFunctionalTitleUseCase)
  })

  it('should call FunctionalTitleRepository.deleteById once', async () => {
    await deleteFunctionalTitleUseCase.execute('id')

    expect(
      functionalTitleRepository.deleteById,
    ).toHaveBeenCalledExactlyOnceWith('id')
  })

  it('should return success when FunctionalTitleRepository.deleteById succeeds', async () => {
    const result = await deleteFunctionalTitleUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when FunctionalTitleRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(functionalTitleRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteFunctionalTitleUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
