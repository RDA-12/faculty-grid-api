import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { CohortStatus, type Cohort } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'

type CreateCohortParamsArgs = {
  name: string
  entryYear: number
  status?: CohortStatus
  createdBy: string
}

/**
 * Params for CreateCohortUseCase
 */
export class CreateCohortParams {
  constructor({
    name,
    entryYear,
    status = CohortStatus.active,
    createdBy,
  }: CreateCohortParamsArgs) {
    this.name = name
    this.entryYear = entryYear
    this.status = status
    this.createdBy = createdBy
  }

  readonly name: string
  readonly entryYear: number
  readonly status: CohortStatus
  readonly createdBy: string
}

/**
 * Use case to create a new cohort
 */
@Injectable()
export class CreateCohortUseCase implements PromiseUseCase<
  CreateCohortParams,
  Cohort
> {
  constructor(private readonly cohortRepository: CohortRepository) {
    this.logger = new Logger('CreateCohortUseCase')
  }

  private readonly logger: Logger

  execute(params: CreateCohortParams): Promise<AppResult<Cohort>> {
    this.logger.debug('delegating save new cohort to CohortRepository', {
      params,
    })
    return this.cohortRepository.save(params)
  }
}
