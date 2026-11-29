import { Module } from '@nestjs/common'
import { BuildingController } from './controllers/building.controller.js'
import { RoomController } from './controllers/room.controller.js'
import { BuildingRepository } from './repositories/building.repository.js'
import { RoomRepository } from './repositories/room.repository.js'
import { CreateBuildingUseCase } from './use-cases/create-building.use-case.js'
import { GetBuildingsUseCase } from './use-cases/get-buildings.use-case.js'
import { GetBuildingByIdUseCase } from './use-cases/get-building-by-id.use-case.js'
import { UpdateBuildingUseCase } from './use-cases/update-building.use-case.js'
import { DeleteBuildingUseCase } from './use-cases/delete-building.use-case.js'
import { CreateRoomUseCase } from './use-cases/create-room.use-case.js'
import { GetRoomsUseCase } from './use-cases/get-rooms.use-case.js'
import { GetRoomByIdUseCase } from './use-cases/get-room-by-id.use-case.js'
import { UpdateRoomUseCase } from './use-cases/update-room.use-case.js'
import { DeleteRoomUseCase } from './use-cases/delete-room.use-case.js'

/**
 * Handle facility master data (campus buildings and rooms)
 */
@Module({
  controllers: [BuildingController, RoomController],
  providers: [
    BuildingRepository,
    RoomRepository,
    CreateBuildingUseCase,
    GetBuildingsUseCase,
    GetBuildingByIdUseCase,
    UpdateBuildingUseCase,
    DeleteBuildingUseCase,
    CreateRoomUseCase,
    GetRoomsUseCase,
    GetRoomByIdUseCase,
    UpdateRoomUseCase,
    DeleteRoomUseCase,
  ],
  exports: [GetBuildingByIdUseCase, GetRoomByIdUseCase],
})
export class FacilityModule {}
