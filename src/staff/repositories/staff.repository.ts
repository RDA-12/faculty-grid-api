import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { StaffDBEntity } from '../../common/database/entities/staff.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { Staff } from '../entities/staff.entity.js'
import {
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateStaffParams } from '../use-cases/create-staff.use-case.js'
import type { GetStaffParams } from '../use-cases/get-staff.use-case.js'
import type { UpdateStaffParams } from '../use-cases/update-staff.use-case.js'

/**
 * Repository to manage staff data
 */
@Injectable()
export class StaffRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(StaffDBEntity)
    this.logger = new Logger('StaffRepository')
  }

  private readonly repository: Repository<StaffDBEntity>
  private readonly logger: Logger

  async save(params: CreateStaffParams): Promise<AppResult<Staff>> {
    try {
      this.logger.debug('start saving new staff', { params })
      const staffDb = await this.repository.save(
        StaffDBEntity.fromParams(params),
      )
      this.logger.debug('staff saved', { data: staffDb })
      return AppResult.success(staffDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
            ),
          )
        }
      }
      this.logger.error('failed to save staff', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetStaffParams,
  ): Promise<AppResult<PaginatedResult<Staff>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('staff')
    if (params?.facultyId) {
      this.logger.debug('filter staff by facultyId')
      query.andWhere('staff.faculty_id = :facultyId', {
        facultyId: params.facultyId,
      })
    }
    if (params?.programId) {
      this.logger.debug('filter staff by programId')
      query.andWhere('staff.program_id = :programId', {
        programId: params.programId,
      })
    }
    if (params?.employmentStatus) {
      this.logger.debug('filter staff by employmentStatus')
      query.andWhere('staff.employment_status = :employmentStatus', {
        employmentStatus: params.employmentStatus,
      })
    }
    if (params?.rankId) {
      this.logger.debug('filter staff by rankId')
      query.andWhere('staff.rank_id = :rankId', {
        rankId: params.rankId,
      })
    }
    if (params?.functionalTitleId) {
      this.logger.debug('filter staff by functionalTitleId')
      query.andWhere('staff.functional_title_id = :functionalTitleId', {
        functionalTitleId: params.functionalTitleId,
      })
    }
    if (params?.academicDegree) {
      this.logger.debug('filter staff by academicDegree')
      query.andWhere('staff.academic_degree = :academicDegree', {
        academicDegree: params.academicDegree,
      })
    }
    if (params?.search) {
      this.logger.debug('filter staff by name or displayName')
      query.andWhere(
        '(staff.name ILIKE :search OR staff.display_name ILIKE :search)',
        {
          search: `%${params.search}%`,
        },
      )
    }
    this.logger.debug('start getting all staff', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'staff.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('staff obtained', { rows, total })
    const staffList = rows.map((it) => it.toDomain())
    return AppResult.success(
      new PaginatedResult({
        data: staffList,
        pagination: new PaginationResult({
          page: page,
          pageSize: pageSize,
          total: total,
        }),
      }),
    )
  }

  async getById(id: string): Promise<AppResult<Staff>> {
    this.logger.debug('start getting staff by id', { id })
    const staffDb = await this.repository.findOne({
      where: { id },
    })
    if (!staffDb) {
      this.logger.debug('staff not found', { id })
      return AppResult.failed(new NotFoundException('Staf tidak ditemukan.'))
    }
    this.logger.debug('staff obtained', { data: staffDb })
    return AppResult.success(staffDb.toDomain())
  }

  async update(params: UpdateStaffParams): Promise<AppResult<Staff>> {
    try {
      this.logger.debug('start updating staff', { params })
      const staffDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!staffDb) {
        this.logger.debug('staff not found for update', { id: params.id })
        return AppResult.failed(new NotFoundException('Staf tidak ditemukan.'))
      }
      staffDb.name = params.name
      staffDb.displayName = params.displayName
      staffDb.facultyId = params.facultyId
      staffDb.programId = params.programId
      staffDb.employmentStatus = params.employmentStatus
      staffDb.rankId = params.rankId
      staffDb.functionalTitleId = params.functionalTitleId
      staffDb.academicDegree = params.academicDegree
      const updated = await this.repository.save(staffDb)
      this.logger.debug('staff updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              'Fakultas, program studi, pangkat, atau jabatan fungsional tidak ditemukan.',
            ),
          )
        }
      }
      this.logger.error('failed to update staff', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get staff', { id })
    const staffDb = await this.repository.findOne({
      where: { id },
    })
    if (!staffDb) {
      this.logger.debug('staff not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting staff')
    await this.repository.softRemove(staffDb)
    this.logger.debug('staff deleted')
    return AppResult.success(null)
  }
}
