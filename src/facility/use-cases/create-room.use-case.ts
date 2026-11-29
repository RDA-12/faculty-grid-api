import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { GetBuildingByIdUseCase } from './get-building-by-id.use-case.js'

/**
 * Params for CreateRoomUseCase
 */
export class CreateRoomParams {
  constructor({
    buildingId,
    name,
    type,
    createdBy,
  }: Required<CreateRoomParams>) {
    this.buildingId = buildingId
    this.name = name
    this.type = type
    this.createdBy = createdBy
  }

  readonly buildingId: string
  readonly name: string
  readonly type: RoomType
  readonly createdBy: string
}

/**
 * Use case to create a new room
 */
@Injectable()
export class CreateRoomUseCase implements PromiseUseCase<
  CreateRoomParams,
  Room
> {
  constructor(
    private readonly roomRepository: RoomRepository,
    private readonly getBuildingByIdUseCase: GetBuildingByIdUseCase,
  ) {
    this.logger = new Logger('CreateRoomUseCase')
  }

  private readonly logger: Logger

  async execute(params: CreateRoomParams): Promise<AppResult<Room>> {
    this.logger.debug('validating building before saving room', { params })
    const buildingResult = await this.getBuildingByIdUseCase.execute(
      params.buildingId,
    )
    if (buildingResult.exception) {
      return AppResult.failed(buildingResult.exception)
    }

    this.logger.debug('delegating save new room to RoomRepository', { params })
    return this.roomRepository.save(params)
  }
}
