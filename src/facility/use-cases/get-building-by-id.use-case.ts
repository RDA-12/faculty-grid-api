import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'

/**
 * Use case to get a single building by ID
 */
@Injectable()
export class GetBuildingByIdUseCase implements PromiseUseCase<
  string,
  Building
> {
  constructor(private readonly buildingRepository: BuildingRepository) {
    this.logger = new Logger('GetBuildingByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<Building>> {
    this.logger.debug('delegating get building by id to BuildingRepository', {
      params,
    })
    return this.buildingRepository.getById(params)
  }
}
