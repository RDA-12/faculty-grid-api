import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { GetBuildingByIdUseCase } from './get-building-by-id.use-case.js'

/**
 * Params for UpdateRoomUseCase
 */
export class UpdateRoomParams {
  constructor({ id, buildingId, name, type }: Required<UpdateRoomParams>) {
    this.id = id
    this.buildingId = buildingId
    this.name = name
    this.type = type
  }

  readonly id: string
  readonly buildingId: string
  readonly name: string
  readonly type: RoomType
}

/**
 * Use case to update an existing room
 */
@Injectable()
export class UpdateRoomUseCase implements PromiseUseCase<
  UpdateRoomParams,
  Room
> {
  constructor(
    private readonly roomRepository: RoomRepository,
    private readonly getBuildingByIdUseCase: GetBuildingByIdUseCase,
  ) {
    this.logger = new Logger('UpdateRoomUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateRoomParams): Promise<AppResult<Room>> {
    this.logger.debug('validating building before updating room', { params })
    const buildingResult = await this.getBuildingByIdUseCase.execute(
      params.buildingId,
    )
    if (buildingResult.exception) {
      return AppResult.failed(buildingResult.exception)
    }

    this.logger.debug('delegating update room to RoomRepository', { params })
    return this.roomRepository.update(params)
  }
}
