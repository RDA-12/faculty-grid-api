import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'

/**
 * Params for CreateBuildingUseCase
 */
export class CreateBuildingParams {
  constructor({ name, createdBy }: Required<CreateBuildingParams>) {
    this.name = name
    this.createdBy = createdBy
  }

  readonly name: string
  readonly createdBy: string
}

/**
 * Use case to create a new building
 */
@Injectable()
export class CreateBuildingUseCase implements PromiseUseCase<
  CreateBuildingParams,
  Building
> {
  constructor(private readonly buildingRepository: BuildingRepository) {
    this.logger = new Logger('CreateBuildingUseCase')
  }

  private readonly logger: Logger

  execute(params: CreateBuildingParams): Promise<AppResult<Building>> {
    this.logger.debug('delegating save new building to BuildingRepository', {
      params,
    })
    return this.buildingRepository.save(params)
  }
}
