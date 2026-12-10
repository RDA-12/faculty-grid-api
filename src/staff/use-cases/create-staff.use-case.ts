import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import type { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import { validateStaffReferences } from './staff-validation.helper.js'

type CreateStaffParamsArgs = {
  name: string
  displayName: string
  facultyId?: string | null
  programId?: string | null
  employmentStatus: EmploymentStatus
  rankId?: string | null
  functionalTitleId?: string | null
  academicDegree: AcademicDegree
  createdBy: string
  actor: AuthzUser
}

/**
 * Params for CreateStaffUseCase
 */
export class CreateStaffParams {
  constructor({
    name,
    displayName,
    facultyId = null,
    programId = null,
    employmentStatus,
    rankId = null,
    functionalTitleId = null,
    academicDegree,
    createdBy,
    actor,
  }: CreateStaffParamsArgs) {
    this.name = name
    this.displayName = displayName
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
    this.employmentStatus = employmentStatus
    this.rankId = rankId ?? null
    this.functionalTitleId = functionalTitleId ?? null
    this.academicDegree = academicDegree
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly name: string
  readonly displayName: string
  readonly facultyId: string | null
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to create a new staff profile
 */
@Injectable()
export class CreateStaffUseCase implements PromiseUseCase<
  CreateStaffParams,
  Staff
> {
  constructor(
    private readonly staffRepository: StaffRepository,
    private readonly getRankByIdUseCase: GetRankByIdUseCase,
    private readonly getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateStaffUseCase')
  }

  private readonly logger: Logger

  async execute(params: CreateStaffParams): Promise<AppResult<Staff>> {
    this.logger.debug('validating staff references', { params })
    const validation = await validateStaffReferences(
      params,
      this.getRankByIdUseCase,
      this.getFunctionalTitleByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    const scopeResult = await this.checkScopeAccessUseCase.execute(
      new CheckScopeAccessParams({
        actor: params.actor,
        facultyId: params.facultyId,
        programId: params.programId,
      }),
    )
    if (scopeResult.exception) {
      return AppResult.failed(scopeResult.exception)
    }

    this.logger.debug('delegating save new staff to StaffRepository', {
      params,
    })
    return this.staffRepository.save(params)
  }
}
