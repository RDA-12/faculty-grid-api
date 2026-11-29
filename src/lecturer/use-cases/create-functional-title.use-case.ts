import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleRepository } from '../repositories/functional-title.repository.js'

/**
 * Params for CreateFunctionalTitleUseCase
 */
export class CreateFunctionalTitleParams {
  constructor({ name, createdBy }: Required<CreateFunctionalTitleParams>) {
    this.name = name
    this.createdBy = createdBy
  }

  readonly name: string
  readonly createdBy: string
}

/**
 * Use case to create new functional title data
 */
@Injectable()
export class CreateFunctionalTitleUseCase implements PromiseUseCase<
  CreateFunctionalTitleParams,
  FunctionalTitle
> {
  constructor(
    private readonly functionalTitleRepository: FunctionalTitleRepository,
  ) {
    this.logger = new Logger('CreateFunctionalTitleUseCase')
  }

  private readonly logger: Logger

  execute(
    params: CreateFunctionalTitleParams,
  ): Promise<AppResult<FunctionalTitle>> {
    this.logger.debug(
      'delegating save new functional title to FunctionalTitleRepository',
      { params },
    )
    return this.functionalTitleRepository.save(params)
  }
}
