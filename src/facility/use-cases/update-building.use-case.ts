import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'

/**
 * Params for UpdateBuildingUseCase
 */
export class UpdateBuildingParams {
  constructor({ id, name }: Required<UpdateBuildingParams>) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}

/**
 * Use case to update an existing building
 */
@Injectable()
export class UpdateBuildingUseCase implements PromiseUseCase<
  UpdateBuildingParams,
  Building
> {
  constructor(private readonly buildingRepository: BuildingRepository) {
    this.logger = new Logger('UpdateBuildingUseCase')
  }

  private readonly logger: Logger

  execute(params: UpdateBuildingParams): Promise<AppResult<Building>> {
    this.logger.debug('delegating update building to BuildingRepository', {
      params,
    })
    return this.buildingRepository.update(params)
  }
}
