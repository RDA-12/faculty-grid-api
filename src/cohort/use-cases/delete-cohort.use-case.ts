import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { CohortRepository } from '../repositories/cohort.repository.js'

/**
 * Use case to delete cohort by id
 */
@Injectable()
export class DeleteCohortUseCase implements PromiseUseCase<string, null> {
  constructor(private readonly cohortRepository: CohortRepository) {
    this.logger = new Logger('DeleteCohortUseCase')
  }

  private readonly logger: Logger

  execute(id: string): Promise<AppResult<null>> {
    this.logger.debug('delegating delete cohort to CohortRepository', { id })
    return this.cohortRepository.deleteById(id)
  }
}
