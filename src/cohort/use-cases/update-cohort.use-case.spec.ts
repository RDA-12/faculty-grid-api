import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import {
  UpdateCohortParams,
  UpdateCohortUseCase,
} from './update-cohort.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('UpdateCohortUseCase', () => {
  const params = new UpdateCohortParams({
    id: 'cohort-id',
    name: 'Angkatan 2020',
    entryYear: 2020,
    status: CohortStatus.graduated,
  })
  const cohort = new Cohort({
    id: params.id,
    name: params.name,
    entryYear: params.entryYear,
    status: params.status,
  })
  let cohortRepository: {
    update: ReturnType<typeof vi.fn>
  }
  let updateCohortUseCase: UpdateCohortUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CohortRepository,
          useValue: {
            update: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        UpdateCohortUseCase,
      ],
    }).compile()

    cohortRepository = moduleRef.get(CohortRepository)
    updateCohortUseCase = moduleRef.get(UpdateCohortUseCase)
  })

  it('should call CohortRepository.update once', async () => {
    await updateCohortUseCase.execute(params)

    expect(cohortRepository.update).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with cohort when CohortRepository.update succeeds', async () => {
    const result = await updateCohortUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(cohort))
  })

  it('should return failed with exception when CohortRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(cohortRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await updateCohortUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
