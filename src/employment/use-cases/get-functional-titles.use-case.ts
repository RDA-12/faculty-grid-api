import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetFunctionalTitlesParams extends Pagination {
  constructor({ page, pageSize, search }: Partial<GetFunctionalTitlesParams>) {
    super({ page, pageSize })
    this.search = search
  }

  readonly search?: string
}

/**
 * Use case to get functional titles
 */
@Injectable()
export class GetFunctionalTitlesUseCase implements PromiseUseCase<
  GetFunctionalTitlesParams,
  PaginatedResult<FunctionalTitle>
> {
  constructor(
    private readonly functionalTitleRepository: FunctionalTitleRepository,
  ) {
    this.logger = new Logger('GetFunctionalTitlesUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetFunctionalTitlesParams,
  ): Promise<AppResult<PaginatedResult<FunctionalTitle>>> {
    this.logger.debug(
      'delegating get functional titles to FunctionalTitleRepository',
      { params },
    )
    return this.functionalTitleRepository.getAll(params)
  }
}
