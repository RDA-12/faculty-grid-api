import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { RoomRepository } from '../repositories/room.repository.js'

/**
 * Use case to delete a room
 */
@Injectable()
export class DeleteRoomUseCase implements PromiseUseCase<string, null> {
  constructor(private readonly roomRepository: RoomRepository) {
    this.logger = new Logger('DeleteRoomUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug('delegating deleting room to RoomRepository', { params })
    return this.roomRepository.deleteById(params)
  }
}
