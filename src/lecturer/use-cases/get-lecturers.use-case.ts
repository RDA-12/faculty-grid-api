import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import type { Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetLecturersParams extends Pagination {
  constructor({
    page,
    pageSize,
    type,
    programId,
    employmentStatus,
    rankId,
    functionalTitleId,
    academicDegree,
    search,
  }: Partial<GetLecturersParams>) {
    super({ page, pageSize })
    this.type = type
    this.programId = programId
    this.employmentStatus = employmentStatus
    this.rankId = rankId
    this.functionalTitleId = functionalTitleId
    this.academicDegree = academicDegree
    this.search = search
  }

  readonly type?: LecturerType
  readonly programId?: string
  readonly employmentStatus?: EmploymentStatus
  readonly rankId?: string
  readonly functionalTitleId?: string
  readonly academicDegree?: AcademicDegree
  readonly search?: string
}

/**
 * Use case to get lecturers
 */
@Injectable()
export class GetLecturersUseCase implements PromiseUseCase<
  GetLecturersParams,
  PaginatedResult<Lecturer>
> {
  constructor(private readonly lecturerRepository: LecturerRepository) {
    this.logger = new Logger('GetLecturersUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetLecturersParams,
  ): Promise<AppResult<PaginatedResult<Lecturer>>> {
    this.logger.debug('delegating get lecturers to LecturerRepository', {
      params,
    })
    return this.lecturerRepository.getAll(params)
  }
}
