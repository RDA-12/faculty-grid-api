import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import type { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import type { AppResult } from '../../common/app-result.js'

export class GetStaffParams extends Pagination {
  constructor({
    page,
    pageSize,
    facultyId,
    programId,
    employmentStatus,
    rankId,
    functionalTitleId,
    academicDegree,
    search,
  }: Partial<GetStaffParams>) {
    super({ page, pageSize })
    this.facultyId = facultyId
    this.programId = programId
    this.employmentStatus = employmentStatus
    this.rankId = rankId
    this.functionalTitleId = functionalTitleId
    this.academicDegree = academicDegree
    this.search = search
  }

  readonly facultyId?: string
  readonly programId?: string
  readonly employmentStatus?: EmploymentStatus
  readonly rankId?: string
  readonly functionalTitleId?: string
  readonly academicDegree?: AcademicDegree
  readonly search?: string
}

/**
 * Use case to get staff
 */
@Injectable()
export class GetStaffUseCase implements PromiseUseCase<
  GetStaffParams,
  PaginatedResult<Staff>
> {
  constructor(private readonly staffRepository: StaffRepository) {
    this.logger = new Logger('GetStaffUseCase')
  }

  private readonly logger: Logger

  execute(params?: GetStaffParams): Promise<AppResult<PaginatedResult<Staff>>> {
    this.logger.debug('delegating get staff to StaffRepository', {
      params,
    })
    return this.staffRepository.getAll(params)
  }
}
