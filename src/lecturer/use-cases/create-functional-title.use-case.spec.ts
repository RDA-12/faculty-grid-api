import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import {
  CreateFunctionalTitleParams,
  CreateFunctionalTitleUseCase,
} from './create-functional-title.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('CreateFunctionalTitleUseCase', () => {
  const params = new CreateFunctionalTitleParams({
    name: 'Lektor',
    createdBy: 'createdBy',
  })
  const functionalTitle = new FunctionalTitle({
    id: 'id',
    name: params.name,
  })
  let functionalTitleRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let createFunctionalTitleUseCase: CreateFunctionalTitleUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: FunctionalTitleRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        CreateFunctionalTitleUseCase,
      ],
    }).compile()

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
    createFunctionalTitleUseCase = moduleRef.get(CreateFunctionalTitleUseCase)
  })

  it('should call FunctionalTitleRepository.save once', async () => {
    await createFunctionalTitleUseCase.execute(params)

    expect(functionalTitleRepository.save).toHaveBeenCalledExactlyOnceWith(
      params,
    )
  })

  it('should return success with functional title when FunctionalTitleRepository.save succeeds', async () => {
    const result = await createFunctionalTitleUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(functionalTitle))
  })

  it('should return failed with exception when FunctionalTitleRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(functionalTitleRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await createFunctionalTitleUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
