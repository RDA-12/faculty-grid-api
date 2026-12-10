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
import { type Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import { validateLecturerReferences } from './lecturer-validation.helper.js'

type UpdateLecturerParamsArgs = {
  id: string
  name: string
  displayName: string
  programId?: string | null
  employmentStatus?: EmploymentStatus | null
  rankId?: string | null
  functionalTitleId?: string | null
  academicDegree: AcademicDegree
  actor: AuthzUser
}

/**
 * Params for UpdateLecturerUseCase
 */
export class UpdateLecturerParams {
  constructor({
    id,
    name,
    displayName,
    programId = null,
    employmentStatus = null,
    rankId = null,
    functionalTitleId = null,
    academicDegree,
    actor,
  }: UpdateLecturerParamsArgs) {
    this.id = id
    this.name = name
    this.displayName = displayName
    this.programId = programId ?? null
    this.employmentStatus = employmentStatus ?? null
    this.rankId = rankId ?? null
    this.functionalTitleId = functionalTitleId ?? null
    this.academicDegree = academicDegree
    this.actor = actor
  }

  readonly id: string
  readonly name: string
  readonly displayName: string
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus | null
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
  readonly actor: AuthzUser
}

/**
 * Use case to update an existing lecturer profile
 */
@Injectable()
export class UpdateLecturerUseCase implements PromiseUseCase<
  UpdateLecturerParams,
  Lecturer
> {
  constructor(
    private readonly lecturerRepository: LecturerRepository,
    private readonly getRankByIdUseCase: GetRankByIdUseCase,
    private readonly getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('UpdateLecturerUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateLecturerParams): Promise<AppResult<Lecturer>> {
    const existing = await this.lecturerRepository.getById(params.id)
    if (existing.exception) {
      return AppResult.failed(existing.exception)
    }

    const isScopedInternal =
      !params.actor.isA(Role.admin) &&
      existing.data!.type === LecturerType.internal

    if (isScopedInternal) {
      const existingScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: existing.data!.programId,
        }),
      )
      if (existingScope.exception) {
        return AppResult.failed(existingScope.exception)
      }
    }

    this.logger.debug('validating lecturer references', { params })
    const validation = await validateLecturerReferences(
      {
        type: existing.data!.type,
        programId: params.programId,
        employmentStatus: params.employmentStatus,
        rankId: params.rankId,
        functionalTitleId: params.functionalTitleId,
      },
      this.getRankByIdUseCase,
      this.getFunctionalTitleByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    if (isScopedInternal && params.programId !== existing.data!.programId) {
      const targetScope = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: params.programId,
        }),
      )
      if (targetScope.exception) {
        return AppResult.failed(targetScope.exception)
      }
    }

    this.logger.debug('delegating update lecturer to LecturerRepository', {
      params,
    })
    return this.lecturerRepository.update(params)
  }
}
