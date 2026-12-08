import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import {
  UpdateFunctionalTitleParams,
  UpdateFunctionalTitleUseCase,
} from './update-functional-title.use-case.js'

describe('UpdateFunctionalTitleUseCase', () => {
  const params = new UpdateFunctionalTitleParams({
    id: 'id',
    name: 'Lektor Kepala',
  })
  const functionalTitle = new FunctionalTitle({
    id: params.id,
    name: params.name,
  })
  let functionalTitleRepository: {
    update: ReturnType<typeof vi.fn>
  }
  let updateFunctionalTitleUseCase: UpdateFunctionalTitleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: FunctionalTitleRepository,
          useValue: {
            update: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        UpdateFunctionalTitleUseCase,
      ],
    }).compile()

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
    updateFunctionalTitleUseCase = moduleRef.get(UpdateFunctionalTitleUseCase)
  })

  it('should call FunctionalTitleRepository.update once', async () => {
    await updateFunctionalTitleUseCase.execute(params)

    expect(functionalTitleRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
  })

  it('should return success with updated functional title when FunctionalTitleRepository.update succeeds', async () => {
    const result = await updateFunctionalTitleUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(functionalTitle))
  })

  it('should return failed with exception when FunctionalTitleRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(functionalTitleRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await updateFunctionalTitleUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
