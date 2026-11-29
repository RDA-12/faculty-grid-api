import { Module } from '@nestjs/common'
import { BuildingController } from './controllers/building.controller.js'
import { BuildingRepository } from './repositories/building.repository.js'
import { CreateBuildingUseCase } from './use-cases/create-building.use-case.js'
import { GetBuildingsUseCase } from './use-cases/get-buildings.use-case.js'
import { GetBuildingByIdUseCase } from './use-cases/get-building-by-id.use-case.js'
import { UpdateBuildingUseCase } from './use-cases/update-building.use-case.js'
import { DeleteBuildingUseCase } from './use-cases/delete-building.use-case.js'

/**
 * Handle facility master data (campus buildings)
 */
@Module({
  controllers: [BuildingController],
  providers: [
    BuildingRepository,
    CreateBuildingUseCase,
    GetBuildingsUseCase,
    GetBuildingByIdUseCase,
    UpdateBuildingUseCase,
    DeleteBuildingUseCase,
  ],
  exports: [GetBuildingByIdUseCase],
})
export class FacilityModule {}
