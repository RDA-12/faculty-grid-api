import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import {
  CreateCohortParams,
  CreateCohortUseCase,
} from './create-cohort.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('CreateCohortUseCase', () => {
  const params = new CreateCohortParams({
    name: 'Angkatan 2024',
    entryYear: 2024,
    createdBy: 'createdBy',
  })
  const cohort = new Cohort({
    id: 'id',
    name: params.name,
    entryYear: params.entryYear,
    status: params.status,
  })
  let cohortRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let createCohortUseCase: CreateCohortUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CohortRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        CreateCohortUseCase,
      ],
    }).compile()

    cohortRepository = moduleRef.get(CohortRepository)
    createCohortUseCase = moduleRef.get(CreateCohortUseCase)
  })

  it('should default status to CohortStatus.active on CreateCohortParams', () => {
    expect(params.status).toBe(CohortStatus.active)
  })

  it('should call CohortRepository.save once', async () => {
    await createCohortUseCase.execute(params)

    expect(cohortRepository.save).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with cohort when CohortRepository.save succeeds', async () => {
    const result = await createCohortUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(cohort))
  })

  it('should return failed with exception when CohortRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(cohortRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await createCohortUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
