import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'

/**
 * Params for UpdateFunctionalTitleUseCase
 */
export class UpdateFunctionalTitleParams {
  constructor({ id, name }: Required<UpdateFunctionalTitleParams>) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}

/**
 * Use case to update an existing functional title
 */
@Injectable()
export class UpdateFunctionalTitleUseCase implements PromiseUseCase<
  UpdateFunctionalTitleParams,
  FunctionalTitle
> {
  constructor(
    private readonly functionalTitleRepository: FunctionalTitleRepository,
  ) {
    this.logger = new Logger('UpdateFunctionalTitleUseCase')
  }

  private readonly logger: Logger

  execute(
    params: UpdateFunctionalTitleParams,
  ): Promise<AppResult<FunctionalTitle>> {
    this.logger.debug(
      'delegating update functional title to FunctionalTitleRepository',
      { params },
    )
    return this.functionalTitleRepository.update(params)
  }
}
