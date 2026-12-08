import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import { GetCohortByIdUseCase } from './get-cohort-by-id.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('GetCohortByIdUseCase', () => {
  const cohort = new Cohort({
    id: 'cohort-id',
    name: 'Angkatan 2024',
    entryYear: 2024,
    status: CohortStatus.active,
  })
  let cohortRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getCohortByIdUseCase: GetCohortByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CohortRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        GetCohortByIdUseCase,
      ],
    }).compile()

    cohortRepository = moduleRef.get(CohortRepository)
    getCohortByIdUseCase = moduleRef.get(GetCohortByIdUseCase)
  })

  it('should call CohortRepository.getById once', async () => {
    await getCohortByIdUseCase.execute('cohort-id')

    expect(cohortRepository.getById).toHaveBeenCalledExactlyOnceWith(
      'cohort-id',
    )
  })

  it('should return success with cohort when CohortRepository.getById succeeds', async () => {
    const result = await getCohortByIdUseCase.execute('cohort-id')

    expect(result).toStrictEqual(AppResult.success(cohort))
  })

  it('should return failed with exception when CohortRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(cohortRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getCohortByIdUseCase.execute('cohort-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
