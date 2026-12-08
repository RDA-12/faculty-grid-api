import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortRepository } from '../repositories/cohort.repository.js'
import type { AppResult } from '../../common/app-result.js'

/**
 * Params for GetCohortsUseCase
 */
export class GetCohortsParams extends Pagination {
  constructor({
    page,
    pageSize,
    entryYear,
    status,
    search,
  }: Partial<GetCohortsParams>) {
    super({ page, pageSize })
    this.entryYear = entryYear
    this.status = status
    this.search = search
  }

  readonly entryYear?: number
  readonly status?: CohortStatus
  readonly search?: string
}

/**
 * Use case to get cohorts
 */
@Injectable()
export class GetCohortsUseCase implements PromiseUseCase<
  GetCohortsParams,
  PaginatedResult<Cohort>
> {
  constructor(private readonly cohortRepository: CohortRepository) {
    this.logger = new Logger('GetCohortsUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetCohortsParams,
  ): Promise<AppResult<PaginatedResult<Cohort>>> {
    this.logger.debug('delegating get cohorts to CohortRepository', { params })
    return this.cohortRepository.getAll(params)
  }
}
