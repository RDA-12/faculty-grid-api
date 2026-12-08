import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { CohortDBEntity } from '../../common/database/entities/cohort.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { Cohort } from '../entities/cohort.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateCohortParams } from '../use-cases/create-cohort.use-case.js'
import type { GetCohortsParams } from '../use-cases/get-cohorts.use-case.js'
import type { UpdateCohortParams } from '../use-cases/update-cohort.use-case.js'

/**
 * Repository to manage cohort data
 */
@Injectable()
export class CohortRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(CohortDBEntity)
    this.logger = new Logger('CohortRepository')
  }

  private readonly repository: Repository<CohortDBEntity>
  private readonly logger: Logger

  async save(params: CreateCohortParams): Promise<AppResult<Cohort>> {
    try {
      this.logger.debug('start saving new cohort', { params })
      const cohortDb = await this.repository.save(
        CohortDBEntity.fromParams(params),
      )
      this.logger.debug('cohort saved', { data: cohortDb })
      return AppResult.success(cohortDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `Angkatan dengan nama ${params.name} sudah ada.`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException('Pengguna tidak ditemukan.'),
          )
        }
      }
      this.logger.error('failed to save cohort', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetCohortsParams,
  ): Promise<AppResult<PaginatedResult<Cohort>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('cohorts')
    if (params?.entryYear !== undefined) {
      this.logger.debug('filter cohorts by entryYear')
      query.andWhere('cohorts.entry_year = :entryYear', {
        entryYear: params.entryYear,
      })
    }
    if (params?.status) {
      this.logger.debug('filter cohorts by status')
      query.andWhere('cohorts.status = :status', {
        status: params.status,
      })
    }
    if (params?.search) {
      this.logger.debug('filter cohorts by name')
      query.andWhere('cohorts.name ILIKE :search', {
        search: `%${params.search}%`,
      })
    }
    this.logger.debug('start getting all cohorts', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'cohorts.entry_year': 'DESC',
        'cohorts.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('cohorts obtained', { rows, total })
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

  async getById(id: string): Promise<AppResult<Cohort>> {
    this.logger.debug('start getting cohort by id', { id })
    const cohortDb = await this.repository.findOne({
      where: { id },
    })
    if (!cohortDb) {
      this.logger.debug('cohort not found', { id })
      return AppResult.failed(
        new NotFoundException('Angkatan tidak ditemukan.'),
      )
    }
    this.logger.debug('cohort obtained', { data: cohortDb })
    return AppResult.success(cohortDb.toDomain())
  }

  async update(params: UpdateCohortParams): Promise<AppResult<Cohort>> {
    try {
      this.logger.debug('start updating cohort', { params })
      const cohortDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!cohortDb) {
        this.logger.debug('cohort not found for update', { id: params.id })
        return AppResult.failed(
          new NotFoundException('Angkatan tidak ditemukan.'),
        )
      }
      cohortDb.name = params.name
      cohortDb.entryYear = params.entryYear
      cohortDb.status = params.status
      const updated = await this.repository.save(cohortDb)
      this.logger.debug('cohort updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `Angkatan dengan nama ${params.name} sudah ada.`,
            ),
          )
        }
      }
      this.logger.error('failed to update cohort', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get cohort', { id })
    const cohortDb = await this.repository.findOne({
      where: { id },
    })
    if (!cohortDb) {
      this.logger.debug('cohort not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting cohort')
    await this.repository.softRemove(cohortDb)
    this.logger.debug('cohort deleted')
    return AppResult.success(null)
  }
}
