import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'

/**
 * Use case to get a single functional title by ID
 */
@Injectable()
export class GetFunctionalTitleByIdUseCase implements PromiseUseCase<
  string,
  FunctionalTitle
> {
  constructor(
    private readonly functionalTitleRepository: FunctionalTitleRepository,
  ) {
    this.logger = new Logger('GetFunctionalTitleByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<FunctionalTitle>> {
    this.logger.debug(
      'delegating get functional title by id to FunctionalTitleRepository',
      { params },
    )
    return this.functionalTitleRepository.getById(params)
  }
}
