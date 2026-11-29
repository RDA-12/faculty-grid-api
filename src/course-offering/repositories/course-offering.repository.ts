import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { CourseOfferingDBEntity } from '../../common/database/entities/course-offering.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateCourseOfferingParams } from '../use-cases/create-course-offering.use-case.js'
import type { GetCourseOfferingsParams } from '../use-cases/get-course-offerings.use-case.js'
import type { UpdateCourseOfferingParams } from '../use-cases/update-course-offering.use-case.js'

/**
 * Repository to manage course offering data
 */
@Injectable()
export class CourseOfferingRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(CourseOfferingDBEntity)
    this.logger = new Logger('CourseOfferingRepository')
  }

  private readonly repository: Repository<CourseOfferingDBEntity>
  private readonly logger: Logger

  async save(
    params: CreateCourseOfferingParams,
  ): Promise<AppResult<CourseOffering>> {
    try {
      this.logger.debug('start saving new course offering', { params })
      const courseOfferingDb = await this.repository.save(
        CourseOfferingDBEntity.fromParams(params),
      )
      this.logger.debug('course offering saved', { data: courseOfferingDb })
      return AppResult.success(courseOfferingDb.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `course offering with name ${params.name} already exists for course ${params.courseId} in term ${params.termId}`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              `term with ID ${params.termId}, course with ID ${params.courseId}, room with ID ${params.roomId}, or user with ID ${params.createdBy} is not found`,
            ),
          )
        }
      }
      this.logger.error('failed to save course offering', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetCourseOfferingsParams,
  ): Promise<AppResult<PaginatedResult<CourseOffering>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.repository.createQueryBuilder('course_offerings')
    if (params?.termId) {
      this.logger.debug('filter course offerings by termId')
      query.andWhere('course_offerings.term_id = :termId', {
        termId: params.termId,
      })
    }
    if (params?.courseId) {
      this.logger.debug('filter course offerings by courseId')
      query.andWhere('course_offerings.course_id = :courseId', {
        courseId: params.courseId,
      })
    }
    if (params?.roomId) {
      this.logger.debug('filter course offerings by roomId')
      query.andWhere('course_offerings.room_id = :roomId', {
        roomId: params.roomId,
      })
    }
    if (params?.search) {
      this.logger.debug('filter course offerings by name')
      query.andWhere('course_offerings.name LIKE :search', {
        search: `%${params.search}%`,
      })
    }
    this.logger.debug('start getting all course offerings', { params })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'course_offerings.created_at': 'DESC',
      })
      .getManyAndCount()
    this.logger.debug('course offerings obtained', { rows, total })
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

  async getById(id: string): Promise<AppResult<CourseOffering>> {
    this.logger.debug('start getting course offering by id', { id })
    const courseOfferingDb = await this.repository.findOne({
      where: { id },
    })
    if (!courseOfferingDb) {
      this.logger.debug('course offering not found', { id })
      return AppResult.failed(
        new NotFoundException(`course offering with ID ${id} is not found`),
      )
    }
    this.logger.debug('course offering obtained', { data: courseOfferingDb })
    return AppResult.success(courseOfferingDb.toDomain())
  }

  async update(
    params: UpdateCourseOfferingParams,
  ): Promise<AppResult<CourseOffering>> {
    try {
      this.logger.debug('start updating course offering', { params })
      const courseOfferingDb = await this.repository.findOne({
        where: { id: params.id },
      })
      if (!courseOfferingDb) {
        this.logger.debug('course offering not found for update', {
          id: params.id,
        })
        return AppResult.failed(
          new NotFoundException(
            `course offering with ID ${params.id} is not found`,
          ),
        )
      }
      courseOfferingDb.termId = params.termId
      courseOfferingDb.courseId = params.courseId
      courseOfferingDb.roomId = params.roomId
      courseOfferingDb.name = params.name
      const updated = await this.repository.save(courseOfferingDb)
      this.logger.debug('course offering updated', { data: updated })
      return AppResult.success(updated.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `course offering with name ${params.name} already exists for course ${params.courseId} in term ${params.termId}`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              `term with ID ${params.termId}, course with ID ${params.courseId}, or room with ID ${params.roomId} is not found`,
            ),
          )
        }
      }
      this.logger.error('failed to update course offering', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get course offering', { id })
    const courseOfferingDb = await this.repository.findOne({
      where: { id },
    })
    if (!courseOfferingDb) {
      this.logger.debug('course offering not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting course offering')
    await this.repository.softRemove(courseOfferingDb)
    this.logger.debug('course offering deleted')
    return AppResult.success(null)
  }
}
