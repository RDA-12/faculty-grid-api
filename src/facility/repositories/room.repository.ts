import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { RoomDBEntity } from '../../common/database/entities/room.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { Room } from '../entities/room.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateRoomParams } from '../use-cases/create-room.use-case.js'
import type { GetRoomsParams } from '../use-cases/get-rooms.use-case.js'
import type { UpdateRoomParams } from '../use-cases/update-room.use-case.js'

/**
 * Repository to manage room data
 */
@Injectable()
export class RoomRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(RoomDBEntity)
    this.logger = new Logger('RoomRepository')
  }

  private readonly repository: Repository<RoomDBEntity>
  private readonly logger: Logger

  async save(params: CreateRoomParams): Promise<AppResult<Room>> {
    try {
      this.logger.debug('start saving new room', { params })
      const roomDb = await this.repository.save(RoomDBEntity.fromParams(params))
      this.logger.debug('room saved', { data: roomDb })
      return AppResult.success(roomDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `room with name ${params.name} already exists in building ${params.buildingId}`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              `building with ID ${params.buildingId} or user with ID ${params.createdBy} is not found`,
            ),
          )
        }
      }
      this.logger.error('failed to save room', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetRoomsParams,
  ): Promise<AppResult<PaginatedResult<Room>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('rooms')
    if (params?.buildingId) {
      this.logger.debug('filter rooms by buildingId')
      query.andWhere('rooms.building_id = :buildingId', {
        buildingId: params.buildingId,
      })
    }
    if (params?.type) {
      this.logger.debug('filter rooms by type')
      query.andWhere('rooms.type = :type', {
        type: params.type,
      })
    }
    if (params?.search) {
      this.logger.debug('filter rooms by name')
      query.andWhere('rooms.name LIKE :search', {
        search: `%${params.search}%`,
      })
    }
    this.logger.debug('start getting all rooms', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'rooms.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('rooms obtained', { rows, total })
    return AppResult.success(
      new PaginatedResult({
        data: rows.map((it) => it.toDomain()),
        pagination: new PaginationResult({
          page: page,
          pageSize: pageSize,
          total: total,
        }),
      }),
    )
  }

  async getById(id: string): Promise<AppResult<Room>> {
    this.logger.debug('start getting room by id', { id })
    const roomDb = await this.repository.findOne({
      where: { id },
    })
    if (!roomDb) {
      this.logger.debug('room not found', { id })
      return AppResult.failed(
        new NotFoundException(`room with ID ${id} is not found`),
      )
    }
    this.logger.debug('room obtained', { data: roomDb })
    return AppResult.success(roomDb.toDomain())
  }

  async update(params: UpdateRoomParams): Promise<AppResult<Room>> {
    try {
      this.logger.debug('start updating room', { params })
      const roomDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!roomDb) {
        this.logger.debug('room not found for update', { id: params.id })
        return AppResult.failed(
          new NotFoundException(`room with ID ${params.id} is not found`),
        )
      }
      roomDb.buildingId = params.buildingId
      roomDb.name = params.name
      roomDb.type = params.type
      const updated = await this.repository.save(roomDb)
      this.logger.debug('room updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `room with name ${params.name} already exists in building ${params.buildingId}`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              `building with ID ${params.buildingId} is not found`,
            ),
          )
        }
      }
      this.logger.error('failed to update room', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get room', { id })
    const roomDb = await this.repository.findOne({
      where: { id },
    })
    if (!roomDb) {
      this.logger.debug('room not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting room')
    await this.repository.softRemove(roomDb)
    this.logger.debug('room deleted')
    return AppResult.success(null)
  }
}
