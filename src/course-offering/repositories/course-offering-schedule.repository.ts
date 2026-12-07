import { Injectable, Logger } from '@nestjs/common'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { CourseOfferingScheduleDBEntity } from '../../common/database/entities/course-offering-schedule.entity.js'
import {
  formatDateOnly,
  formatTimeOnly,
} from '../../common/database/entities/common.entity.js'
import { AppResult } from '../../common/app-result.js'
import type { CourseOfferingSchedule } from '../entities/course-offering-schedule.entity.js'
import {
  AlreadyExistsException,
  ConflictException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import type { CreateCourseOfferingScheduleParams } from '../use-cases/create-course-offering-schedule.use-case.js'
import type { GetCourseOfferingSchedulesParams } from '../use-cases/get-course-offering-schedules.use-case.js'
import type { UpdateCourseOfferingScheduleParams } from '../use-cases/update-course-offering-schedule.use-case.js'

/**
 * Repository to manage course offering schedule data
 */
@Injectable()
export class CourseOfferingScheduleRepository {
  constructor(private readonly dataSource: DataSource) {
    this.repository = dataSource.getRepository(CourseOfferingScheduleDBEntity)
    this.logger = new Logger('CourseOfferingScheduleRepository')
  }

  private readonly repository: Repository<CourseOfferingScheduleDBEntity>
  private readonly logger: Logger

  private createBaseQuery(
    repo: Repository<CourseOfferingScheduleDBEntity> = this.repository,
  ) {
    return repo
      .createQueryBuilder('schedules')
      .withDeleted()
      .innerJoinAndSelect('schedules.courseOffering', 'course_offerings')
      .innerJoinAndSelect('course_offerings.course', 'course')
      .innerJoinAndSelect('schedules.lecturer', 'lecturer')
      .leftJoinAndSelect('schedules.room', 'room')
      .where('schedules.deleted_at IS NULL')
  }

  private findOneWithRelations(
    id: string,
    repo: Repository<CourseOfferingScheduleDBEntity> = this.repository,
  ): Promise<CourseOfferingScheduleDBEntity | null> {
    return this.createBaseQuery(repo)
      .andWhere('schedules.id = :id', { id })
      .getOne()
  }

  private async checkAdjacentWeekOrder(
    repo: Repository<CourseOfferingScheduleDBEntity>,
    courseOfferingId: string,
    weekNumber: number,
    date: string,
    excludeId?: string,
  ): Promise<AppResult<null>> {
    const prevQuery = repo
      .createQueryBuilder('schedules')
      .where('schedules.course_offering_id = :courseOfferingId', {
        courseOfferingId,
      })
      .andWhere('schedules.week_number < :weekNumber', { weekNumber })
    if (excludeId) {
      prevQuery.andWhere('schedules.id != :excludeId', { excludeId })
    }
    const prev = await prevQuery
      .orderBy('schedules.week_number', 'DESC')
      .getOne()

    if (prev && date <= formatDateOnly(prev.date)) {
      return AppResult.failed(
        new ConflictException(
          `Jadwal minggu ke-${weekNumber} (${date}) harus setelah jadwal minggu ke-${prev.weekNumber} (${formatDateOnly(prev.date)}).`,
        ),
      )
    }

    const nextQuery = repo
      .createQueryBuilder('schedules')
      .where('schedules.course_offering_id = :courseOfferingId', {
        courseOfferingId,
      })
      .andWhere('schedules.week_number > :weekNumber', { weekNumber })
    if (excludeId) {
      nextQuery.andWhere('schedules.id != :excludeId', { excludeId })
    }
    const next = await nextQuery
      .orderBy('schedules.week_number', 'ASC')
      .getOne()

    if (next && date >= formatDateOnly(next.date)) {
      return AppResult.failed(
        new ConflictException(
          `Jadwal minggu ke-${weekNumber} (${date}) harus sebelum jadwal minggu ke-${next.weekNumber} (${formatDateOnly(next.date)}).`,
        ),
      )
    }

    return AppResult.success(null)
  }

  private async checkTimeConflicts(
    repo: Repository<CourseOfferingScheduleDBEntity>,
    params: {
      date: string
      startTime: string
      endTime: string
      lecturerId: string
      roomId: string | null
    },
    excludeId?: string,
  ): Promise<AppResult<null>> {
    if (params.roomId !== null) {
      const roomQuery = repo
        .createQueryBuilder('schedules')
        .where('schedules.room_id = :roomId', { roomId: params.roomId })
        .andWhere('schedules.date = :date', { date: params.date })
        .andWhere('schedules.start_time < :endTime', {
          endTime: params.endTime,
        })
        .andWhere('schedules.end_time > :startTime', {
          startTime: params.startTime,
        })
      if (excludeId) {
        roomQuery.andWhere('schedules.id != :excludeId', { excludeId })
      }
      const roomConflict = await roomQuery.getOne()
      if (roomConflict) {
        return AppResult.failed(
          new ConflictException(
            `Ruangan sudah digunakan pada tanggal ${params.date} pukul ${formatTimeOnly(roomConflict.startTime)}-${formatTimeOnly(roomConflict.endTime)}.`,
          ),
        )
      }
    }

    const lecturerQuery = repo
      .createQueryBuilder('schedules')
      .where('schedules.lecturer_id = :lecturerId', {
        lecturerId: params.lecturerId,
      })
      .andWhere('schedules.date = :date', { date: params.date })
      .andWhere('schedules.start_time < :endTime', { endTime: params.endTime })
      .andWhere('schedules.end_time > :startTime', {
        startTime: params.startTime,
      })
    if (excludeId) {
      lecturerQuery.andWhere('schedules.id != :excludeId', { excludeId })
    }
    const lecturerConflict = await lecturerQuery.getOne()
    if (lecturerConflict) {
      return AppResult.failed(
        new ConflictException(
          `Dosen sudah memiliki jadwal pada tanggal ${params.date} pukul ${formatTimeOnly(lecturerConflict.startTime)}-${formatTimeOnly(lecturerConflict.endTime)}.`,
        ),
      )
    }

    return AppResult.success(null)
  }

  async save(
    params: CreateCourseOfferingScheduleParams,
  ): Promise<AppResult<CourseOfferingSchedule>> {
    try {
      this.logger.debug('start saving new course offering schedule', { params })
      const result = await this.dataSource.transaction(async (manager) => {
        const repo = manager.getRepository(CourseOfferingScheduleDBEntity)

        const orderCheck = await this.checkAdjacentWeekOrder(
          repo,
          params.courseOfferingId,
          params.weekNumber,
          params.date,
        )
        if (orderCheck.exception) {
          return AppResult.failed<CourseOfferingSchedule>(orderCheck.exception)
        }

        const conflictCheck = await this.checkTimeConflicts(repo, params)
        if (conflictCheck.exception) {
          return AppResult.failed<CourseOfferingSchedule>(
            conflictCheck.exception,
          )
        }

        const saved = await repo.save(
          CourseOfferingScheduleDBEntity.fromParams(params),
        )
        const reloaded = await this.findOneWithRelations(saved.id, repo)
        return AppResult.success(reloaded!.toDomain())
      })
      this.logger.debug('course offering schedule save finished', { result })
      return result
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              `Jadwal minggu ke-${params.weekNumber} sudah ada untuk kelas mata kuliah ini.`,
            ),
          )
        }
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              'Kelas mata kuliah, dosen, ruangan, atau pengguna tidak ditemukan.',
            ),
          )
        }
      }
      this.logger.error('failed to save course offering schedule', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetCourseOfferingSchedulesParams,
  ): Promise<AppResult<PaginatedResult<CourseOfferingSchedule>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    const query = this.createBaseQuery()
    if (params?.termId) {
      this.logger.debug('filter schedules by termId')
      query.andWhere('course_offerings.term_id = :termId', {
        termId: params.termId,
      })
    }
    if (params?.courseOfferingId) {
      this.logger.debug('filter schedules by courseOfferingId')
      query.andWhere('schedules.course_offering_id = :courseOfferingId', {
        courseOfferingId: params.courseOfferingId,
      })
    }
    if (params?.lecturerId) {
      this.logger.debug('filter schedules by lecturerId')
      query.andWhere('schedules.lecturer_id = :lecturerId', {
        lecturerId: params.lecturerId,
      })
    }
    if (params?.roomId) {
      this.logger.debug('filter schedules by roomId')
      query.andWhere('schedules.room_id = :roomId', {
        roomId: params.roomId,
      })
    }
    if (params?.dateFrom) {
      this.logger.debug('filter schedules by dateFrom')
      query.andWhere('schedules.date >= :dateFrom', {
        dateFrom: params.dateFrom,
      })
    }
    if (params?.dateTo) {
      this.logger.debug('filter schedules by dateTo')
      query.andWhere('schedules.date <= :dateTo', {
        dateTo: params.dateTo,
      })
    }
    if (params?.search) {
      this.logger.debug(
        'filter schedules by course, course offering, lecturer, or room',
      )
      query.andWhere(
        '(course.code ILIKE :search OR course.name ILIKE :search OR course_offerings.name ILIKE :search OR lecturer.name ILIKE :search OR lecturer.display_name ILIKE :search OR room.name ILIKE :search)',
        {
          search: `%${params.search}%`,
        },
      )
    }
    this.logger.debug('start getting all course offering schedules', {
      params,
    })
    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'schedules.date': 'ASC',
        'schedules.start_time': 'ASC',
        'schedules.week_number': 'ASC',
      })
      .getManyAndCount()
    this.logger.debug('course offering schedules obtained', { rows, total })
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

  async getById(id: string): Promise<AppResult<CourseOfferingSchedule>> {
    this.logger.debug('start getting course offering schedule by id', { id })
    const scheduleDb = await this.findOneWithRelations(id)
    if (!scheduleDb) {
      this.logger.debug('course offering schedule not found', { id })
      return AppResult.failed(
        new NotFoundException('Jadwal kelas mata kuliah tidak ditemukan.'),
      )
    }
    this.logger.debug('course offering schedule obtained', {
      data: scheduleDb,
    })
    return AppResult.success(scheduleDb.toDomain())
  }

  async update(
    params: UpdateCourseOfferingScheduleParams,
  ): Promise<AppResult<CourseOfferingSchedule>> {
    try {
      this.logger.debug('start updating course offering schedule', { params })
      const result = await this.dataSource.transaction(async (manager) => {
        const repo = manager.getRepository(CourseOfferingScheduleDBEntity)
        const existing = await repo.findOne({
          where: { id: params.id },
        })
        if (!existing) {
          return AppResult.failed<CourseOfferingSchedule>(
            new NotFoundException('Jadwal kelas mata kuliah tidak ditemukan.'),
          )
        }

        const orderCheck = await this.checkAdjacentWeekOrder(
          repo,
          existing.courseOfferingId,
          existing.weekNumber,
          params.date,
          existing.id,
        )
        if (orderCheck.exception) {
          return AppResult.failed<CourseOfferingSchedule>(orderCheck.exception)
        }

        const conflictCheck = await this.checkTimeConflicts(
          repo,
          params,
          existing.id,
        )
        if (conflictCheck.exception) {
          return AppResult.failed<CourseOfferingSchedule>(
            conflictCheck.exception,
          )
        }

        existing.date = params.date
        existing.startTime = params.startTime
        existing.endTime = params.endTime
        existing.lecturerId = params.lecturerId
        existing.roomId = params.roomId
        const updated = await repo.save(existing)
        const reloaded = await this.findOneWithRelations(updated.id, repo)
        return AppResult.success(reloaded!.toDomain())
      })
      this.logger.debug('course offering schedule update finished', { result })
      return result
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException('Dosen atau ruangan tidak ditemukan.'),
          )
        }
      }
      this.logger.error('failed to update course offering schedule', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    this.logger.debug('start get course offering schedule', { id })
    const scheduleDb = await this.findOneWithRelations(id)
    if (!scheduleDb) {
      this.logger.debug('course offering schedule not found. skip deletion')
      return AppResult.success(null)
    }
    this.logger.debug('start deleting course offering schedule')
    await this.repository.softRemove(scheduleDb)
    this.logger.debug('course offering schedule deleted')
    return AppResult.success(null)
  }
}
