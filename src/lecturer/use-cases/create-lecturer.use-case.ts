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
import { type Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import { validateLecturerReferences } from './lecturer-validation.helper.js'

type CreateLecturerParamsArgs = {
  type: LecturerType
  name: string
  displayName: string
  programId?: string | null
  employmentStatus?: EmploymentStatus | null
  rankId?: string | null
  functionalTitleId?: string | null
  academicDegree: AcademicDegree
  createdBy: string
  actor: AuthzUser
}

/**
 * Params for CreateLecturerUseCase
 */
export class CreateLecturerParams {
  constructor({
    type,
    name,
    displayName,
    programId = null,
    employmentStatus = null,
    rankId = null,
    functionalTitleId = null,
    academicDegree,
    createdBy,
    actor,
  }: CreateLecturerParamsArgs) {
    this.type = type
    this.name = name
    this.displayName = displayName
    this.programId = programId ?? null
    this.employmentStatus = employmentStatus ?? null
    this.rankId = rankId ?? null
    this.functionalTitleId = functionalTitleId ?? null
    this.academicDegree = academicDegree
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly type: LecturerType
  readonly name: string
  readonly displayName: string
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus | null
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to create a new lecturer profile
 */
@Injectable()
export class CreateLecturerUseCase implements PromiseUseCase<
  CreateLecturerParams,
  Lecturer
> {
  constructor(
    private readonly lecturerRepository: LecturerRepository,
    private readonly getRankByIdUseCase: GetRankByIdUseCase,
    private readonly getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateLecturerUseCase')
  }

  private readonly logger: Logger

  async execute(params: CreateLecturerParams): Promise<AppResult<Lecturer>> {
    this.logger.debug('validating lecturer references', { params })
    const validation = await validateLecturerReferences(
      params,
      this.getRankByIdUseCase,
      this.getFunctionalTitleByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    if (params.type === LecturerType.internal) {
      const scopeResult = await this.checkScopeAccessUseCase.execute(
        new CheckScopeAccessParams({
          actor: params.actor,
          programId: params.programId,
        }),
      )
      if (scopeResult.exception) {
        return AppResult.failed(scopeResult.exception)
      }
    }

    this.logger.debug('delegating save new lecturer to LecturerRepository', {
      params,
    })
    return this.lecturerRepository.save(params)
  }
}
