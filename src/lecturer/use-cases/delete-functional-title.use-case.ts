import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'

/**
 * Use case to delete a functional title
 */
@Injectable()
export class DeleteFunctionalTitleUseCase implements PromiseUseCase<
  string,
  null
> {
  constructor(
    private readonly functionalTitleRepository: FunctionalTitleRepository,
  ) {
    this.logger = new Logger('DeleteFunctionalTitleUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug(
      'delegating deleting functional title to FunctionalTitleRepository',
      { params },
    )
    return this.functionalTitleRepository.deleteById(params)
  }
}
