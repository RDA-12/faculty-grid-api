import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetRoomsParams extends Pagination {
  constructor({
    page,
    pageSize,
    buildingId,
    type,
    search,
  }: Partial<GetRoomsParams>) {
    super({ page, pageSize })
    this.buildingId = buildingId
    this.type = type
    this.search = search
  }

  readonly buildingId?: string
  readonly type?: RoomType
  readonly search?: string
}

/**
 * Use case to get rooms
 */
@Injectable()
export class GetRoomsUseCase implements PromiseUseCase<
  GetRoomsParams,
  PaginatedResult<Room>
> {
  constructor(private readonly roomRepository: RoomRepository) {
    this.logger = new Logger('GetRoomsUseCase')
  }

  private readonly logger: Logger

  execute(params?: GetRoomsParams): Promise<AppResult<PaginatedResult<Room>>> {
    this.logger.debug('delegating get rooms to RoomRepository', { params })
    return this.roomRepository.getAll(params)
  }
}
