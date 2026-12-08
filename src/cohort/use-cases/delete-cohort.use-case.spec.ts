import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import { DeleteCohortUseCase } from './delete-cohort.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('DeleteCohortUseCase', () => {
  let cohortRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteCohortUseCase: DeleteCohortUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CohortRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteCohortUseCase,
      ],
    }).compile()

    cohortRepository = moduleRef.get(CohortRepository)
    deleteCohortUseCase = moduleRef.get(DeleteCohortUseCase)
  })

  it('should call CohortRepository.deleteById once', async () => {
    await deleteCohortUseCase.execute('cohort-id')

    expect(cohortRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'cohort-id',
    )
  })

  it('should return success with null when CohortRepository.deleteById succeeds', async () => {
    const result = await deleteCohortUseCase.execute('cohort-id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when CohortRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(cohortRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteCohortUseCase.execute('cohort-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
