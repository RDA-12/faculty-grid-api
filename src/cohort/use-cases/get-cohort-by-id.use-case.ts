import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { Cohort } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import type { AppResult } from '../../common/app-result.js'

/**
 * Use case to get cohort by id
 */
@Injectable()
export class GetCohortByIdUseCase implements PromiseUseCase<string, Cohort> {
  constructor(private readonly cohortRepository: CohortRepository) {
    this.logger = new Logger('GetCohortByIdUseCase')
  }

  private readonly logger: Logger

  execute(id: string): Promise<AppResult<Cohort>> {
    this.logger.debug('delegating get cohort by id to CohortRepository', {
      id,
    })
    return this.cohortRepository.getById(id)
  }
}
