import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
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

type UpdateStaffParamsArgs = {
  id: string
  name: string
  displayName: string
  facultyId?: string | null
  programId?: string | null
  employmentStatus: EmploymentStatus
  rankId?: string | null
  functionalTitleId?: string | null
  academicDegree: AcademicDegree
  actor: AuthzUser
}

/**
 * Params for UpdateStaffUseCase
 */
export class UpdateStaffParams {
  constructor({
    id,
    name,
    displayName,
    facultyId = null,
    programId = null,
    employmentStatus,
    rankId = null,
    functionalTitleId = null,
    academicDegree,
    actor,
  }: UpdateStaffParamsArgs) {
    this.id = id
    this.name = name
    this.displayName = displayName
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
    this.employmentStatus = employmentStatus
    this.rankId = rankId ?? null
    this.functionalTitleId = functionalTitleId ?? null
    this.academicDegree = academicDegree
    this.actor = actor
  }

  readonly id: string
  readonly name: string
  readonly displayName: string
  readonly facultyId: string | null
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
  readonly actor: AuthzUser
}

/**
 * Use case to update an existing staff profile
 */
@Injectable()
export class UpdateStaffUseCase implements PromiseUseCase<
  UpdateStaffParams,
  Staff
> {
  constructor(
    private readonly staffRepository: StaffRepository,
    private readonly getRankByIdUseCase: GetRankByIdUseCase,
    private readonly getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('UpdateStaffUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateStaffParams): Promise<AppResult<Staff>> {
    let existingScopeRef: {
      facultyId: string | null
      programId: string | null
    } | null = null

    if (!params.actor.isA(Role.admin)) {
      const existing = await this.staffRepository.getById(params.id)
      if (existing.exception) {
        return AppResult.failed(existing.exception)
      }

      existingScopeRef = {
        facultyId: existing.data!.facultyId,
        programId: existing.data!.programId,
      }

      const existingScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          facultyId: existingScopeRef.facultyId,
          programId: existingScopeRef.programId,
        }),
      )
      if (existingScope.exception) {
        return AppResult.failed(existingScope.exception)
      }
    }

    this.logger.debug('validating staff references', { params })
    const validation = await validateStaffReferences(
      params,
      this.getRankByIdUseCase,
      this.getFunctionalTitleByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    if (
      existingScopeRef !== null &&
      (params.facultyId !== existingScopeRef.facultyId ||
        params.programId !== existingScopeRef.programId)
    ) {
      const targetScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          facultyId: params.facultyId,
          programId: params.programId,
        }),
      )
      if (targetScope.exception) {
        return AppResult.failed(targetScope.exception)
      }
    }

    this.logger.debug('delegating update staff to StaffRepository', {
      params,
    })
    return this.staffRepository.update(params)
  }
}
