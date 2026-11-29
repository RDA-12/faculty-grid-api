import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Room } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'

/**
 * Use case to get a single room by ID
 */
@Injectable()
export class GetRoomByIdUseCase implements PromiseUseCase<string, Room> {
  constructor(private readonly roomRepository: RoomRepository) {
    this.logger = new Logger('GetRoomByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<Room>> {
    this.logger.debug('delegating get room by id to RoomRepository', { params })
    return this.roomRepository.getById(params)
  }
}
