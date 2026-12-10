import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type { LecturerTitle } from '../entities/lecturer-title.entity.js'
import { LecturerTitleRepository } from '../repositories/lecturer-title.repository.js'
import { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import { GetTitleByIdUseCase } from '../../organization/user-cases/get-title-by-id.use-case.js'
import { validateLecturerTitleAssignment } from './lecturer-title-validation.helper.js'

type CreateLecturerTitleParamsArgs = {
  lecturerId: string
  titleId: string
  facultyId?: string | null
  programId?: string | null
  startDate: string
  endDate?: string | null
  createdBy: string
  actor: AuthzUser
}

/**
 * Params for CreateLecturerTitleUseCase
 */
export class CreateLecturerTitleParams {
  constructor({
    lecturerId,
    titleId,
    facultyId = null,
    programId = null,
    startDate,
    endDate = null,
    createdBy,
    actor,
  }: CreateLecturerTitleParamsArgs) {
    this.lecturerId = lecturerId
    this.titleId = titleId
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
    this.startDate = startDate
    this.endDate = endDate ?? null
    this.createdBy = createdBy
    this.actor = actor
  }

  readonly lecturerId: string
  readonly titleId: string
  readonly facultyId: string | null
  readonly programId: string | null
  readonly startDate: string
  readonly endDate: string | null
  readonly createdBy: string
  readonly actor: AuthzUser
}

/**
 * Use case to assign a structural title to a lecturer (rotating any active holder)
 */
@Injectable()
export class CreateLecturerTitleUseCase implements PromiseUseCase<
  CreateLecturerTitleParams,
  LecturerTitle
> {
  constructor(
    private readonly lecturerTitleRepository: LecturerTitleRepository,
    private readonly getLecturerByIdUseCase: GetLecturerByIdUseCase,
    private readonly getTitleByIdUseCase: GetTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('CreateLecturerTitleUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: CreateLecturerTitleParams,
  ): Promise<AppResult<LecturerTitle>> {
    this.logger.debug('validating lecturer title assignment', { params })
    const validation = await validateLecturerTitleAssignment(
      params,
      this.getLecturerByIdUseCase,
      this.getTitleByIdUseCase,
    )
    if (validation.exception) {
      return AppResult.failed(validation.exception)
    }

    const scopeResult = await this.checkScopeAccessUseCase.execute(
      new CheckScopeAccessParams({
        actor: params.actor,
        facultyId: params.facultyId,
        programId: params.programId,
        allowProgramAdmin: false,
      }),
    )
    if (scopeResult.exception) {
      return AppResult.failed(scopeResult.exception)
    }

    this.logger.debug(
      'delegating save new lecturer title to LecturerTitleRepository',
      { params },
    )
    return this.lecturerTitleRepository.save(params)
  }
}
