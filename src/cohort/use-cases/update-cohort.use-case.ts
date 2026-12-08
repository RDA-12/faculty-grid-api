import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'

/**
 * Params for UpdateCohortUseCase
 */
export class UpdateCohortParams {
  constructor({ id, name, entryYear, status }: Required<UpdateCohortParams>) {
    this.id = id
    this.name = name
    this.entryYear = entryYear
    this.status = status
  }

  readonly id: string
  readonly name: string
  readonly entryYear: number
  readonly status: CohortStatus
}

/**
 * Use case to update an existing cohort
 */
@Injectable()
export class UpdateCohortUseCase implements PromiseUseCase<
  UpdateCohortParams,
  Cohort
> {
  constructor(private readonly cohortRepository: CohortRepository) {
    this.logger = new Logger('UpdateCohortUseCase')
  }

  private readonly logger: Logger

  execute(params: UpdateCohortParams): Promise<AppResult<Cohort>> {
    this.logger.debug('delegating update cohort to CohortRepository', {
      params,
    })
    return this.cohortRepository.update(params)
  }
}
