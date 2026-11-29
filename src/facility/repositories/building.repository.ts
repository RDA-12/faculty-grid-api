import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { BuildingDBEntity } from '../../common/database/entities/building.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { Building } from '../entities/building.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateBuildingParams } from '../use-cases/create-building.use-case.js'
import type { GetBuildingsParams } from '../use-cases/get-buildings.use-case.js'
import type { UpdateBuildingParams } from '../use-cases/update-building.use-case.js'

/**
 * Repository to manage building data
 */
@Injectable()
export class BuildingRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(BuildingDBEntity)
    this.logger = new Logger('BuildingRepository')
  }

  private readonly repository: Repository<BuildingDBEntity>
  private readonly logger: Logger

  async save(params: CreateBuildingParams): Promise<AppResult<Building>> {
    try {
      this.logger.debug('start saving new building', { params })
      const buildingDb = await this.repository.save(
        BuildingDBEntity.fromParams(params),
      )
      this.logger.debug('building saved', { data: buildingDb })
      return AppResult.success(buildingDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `building with name ${params.name} already exists`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              `user with ID ${params.createdBy} is not found`,
            ),
          )
        }
      }
      this.logger.error('failed to save building', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetBuildingsParams,
  ): Promise<AppResult<PaginatedResult<Building>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('buildings')
    if (params?.search) {
      this.logger.debug('filter buildings by name')
      query.andWhere('buildings.name LIKE :search', {
        search: `%${params.search}%`,
      })
    }
    this.logger.debug('start getting all buildings', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'buildings.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('buildings obtained', { rows, total })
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

  async getById(id: string): Promise<AppResult<Building>> {
    this.logger.debug('start getting building by id', { id })
    const buildingDb = await this.repository.findOne({
      where: { id },
    })
    if (!buildingDb) {
      this.logger.debug('building not found', { id })
      return AppResult.failed(
        new NotFoundException(`building with ID ${id} is not found`),
      )
    }
    this.logger.debug('building obtained', { data: buildingDb })
    return AppResult.success(buildingDb.toDomain())
  }

  async update(params: UpdateBuildingParams): Promise<AppResult<Building>> {
    try {
      this.logger.debug('start updating building', { params })
      const buildingDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!buildingDb) {
        this.logger.debug('building not found for update', { id: params.id })
        return AppResult.failed(
          new NotFoundException(`building with ID ${params.id} is not found`),
        )
      }
      buildingDb.name = params.name
      const updated = await this.repository.save(buildingDb)
      this.logger.debug('building updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `building with name ${params.name} already exists`,
            ),
          )
        }
      }
      this.logger.error('failed to update building', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get building with its rooms', { id })
    const buildingDb = await this.repository.findOne({
      where: { id },
      relations: {
        rooms: true,
      },
    })
    if (!buildingDb) {
      this.logger.debug('building not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting building')
    await this.repository.softRemove(buildingDb)
    this.logger.debug('building deleted')
    return AppResult.success(null)
  }
}
