import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetBuildingsParams extends Pagination {
  constructor({ page, pageSize, search }: Partial<GetBuildingsParams>) {
    super({ page, pageSize })
    this.search = search
  }

  readonly search?: string
}

/**
 * Use case to get buildings
 */
@Injectable()
export class GetBuildingsUseCase implements PromiseUseCase<
  GetBuildingsParams,
  PaginatedResult<Building>
> {
  constructor(private readonly buildingRepository: BuildingRepository) {
    this.logger = new Logger('GetBuildingsUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetBuildingsParams,
  ): Promise<AppResult<PaginatedResult<Building>>> {
    this.logger.debug('delegating get buildings to BuildingRepository', {
      params,
    })
    return this.buildingRepository.getAll(params)
  }
}
