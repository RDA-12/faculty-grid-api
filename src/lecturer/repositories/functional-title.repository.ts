import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { FunctionalTitleDBEntity } from '../../common/database/entities/functional-title.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { FunctionalTitle } from '../entities/functional-title.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateFunctionalTitleParams } from '../use-cases/create-functional-title.use-case.js'
import type { GetFunctionalTitlesParams } from '../use-cases/get-functional-titles.use-case.js'
import type { UpdateFunctionalTitleParams } from '../use-cases/update-functional-title.use-case.js'

/**
 * Repository to manage functional title data
 */
@Injectable()
export class FunctionalTitleRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(FunctionalTitleDBEntity)
    this.logger = new Logger('FunctionalTitleRepository')
  }

  private readonly repository: Repository<FunctionalTitleDBEntity>
  private readonly logger: Logger

  async save(
    params: CreateFunctionalTitleParams,
  ): Promise<AppResult<FunctionalTitle>> {
    try {
      this.logger.debug('start saving new functional title', { params })
      const functionalTitleDb = await this.repository.save(
        FunctionalTitleDBEntity.fromParams(params),
      )
      this.logger.debug('functional title saved', { data: functionalTitleDb })
      return AppResult.success(functionalTitleDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `functional title with name ${params.name} already exists`,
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
      this.logger.error('failed to save functional title', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetFunctionalTitlesParams,
  ): Promise<AppResult<PaginatedResult<FunctionalTitle>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('functional_titles')
    if (params?.search) {
      this.logger.debug('filter functional titles by name')
      query.andWhere('functional_titles.name LIKE :search', {
        search: `%${params.search}%`,
      })
    }
    this.logger.debug('start getting all functional titles', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'functional_titles.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('functional titles obtained', { rows, total })
    const functionalTitles = rows.map((it) => it.toDomain())
    return AppResult.success(
      new PaginatedResult({
        data: functionalTitles,
        pagination: new PaginationResult({
          page: page,
          pageSize: pageSize,
          total: total,
        }),
      }),
    )
  }

  async getById(id: string): Promise<AppResult<FunctionalTitle>> {
    this.logger.debug('start getting functional title by id', { id })
    const functionalTitleDb = await this.repository.findOne({
      where: { id },
    })
    if (!functionalTitleDb) {
      this.logger.debug('functional title not found', { id })
      return AppResult.failed(
        new NotFoundException(`functional title with ID ${id} is not found`),
      )
    }
    this.logger.debug('functional title obtained', { data: functionalTitleDb })
    return AppResult.success(functionalTitleDb.toDomain())
  }

  async update(
    params: UpdateFunctionalTitleParams,
  ): Promise<AppResult<FunctionalTitle>> {
    try {
      this.logger.debug('start updating functional title', { params })
      const functionalTitleDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!functionalTitleDb) {
        this.logger.debug('functional title not found for update', {
          id: params.id,
        })
        return AppResult.failed(
          new NotFoundException(
            `functional title with ID ${params.id} is not found`,
          ),
        )
      }
      functionalTitleDb.name = params.name
      const updated = await this.repository.save(functionalTitleDb)
      this.logger.debug('functional title updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `functional title with name ${params.name} already exists`,
            ),
          )
        }
      }
      this.logger.error('failed to update functional title', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get functional title', { id })
    const functionalTitleDb = await this.repository.findOne({
      where: { id },
    })
    if (!functionalTitleDb) {
      this.logger.debug('functional title not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting functional title')
    await this.repository.softRemove(functionalTitleDb)
    this.logger.debug('functional title deleted')
    return AppResult.success(null)
  }
}
