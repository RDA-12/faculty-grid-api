import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { BuildingRepository } from '../repositories/building.repository.js'

/**
 * Use case to delete a building
 */
@Injectable()
export class DeleteBuildingUseCase implements PromiseUseCase<string, null> {
  constructor(private readonly buildingRepository: BuildingRepository) {
    this.logger = new Logger('DeleteBuildingUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug('delegating deleting building to BuildingRepository', {
      params,
    })
    return this.buildingRepository.deleteById(params)
  }
}
