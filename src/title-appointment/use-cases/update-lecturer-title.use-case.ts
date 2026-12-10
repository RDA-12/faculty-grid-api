import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import type { LecturerTitle } from '../entities/lecturer-title.entity.js'
import { LecturerTitleRepository } from '../repositories/lecturer-title.repository.js'
import { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import { GetTitleByIdUseCase } from '../../organization/user-cases/get-title-by-id.use-case.js'
import { validateLecturerTitleAssignment } from './lecturer-title-validation.helper.js'

type UpdateLecturerTitleParamsArgs = {
  id: string
  lecturerId: string
  titleId: string
  facultyId?: string | null
  programId?: string | null
  startDate: string
  endDate?: string | null
  actor: AuthzUser
}

/**
 * Params for UpdateLecturerTitleUseCase
 */
export class UpdateLecturerTitleParams {
  constructor({
    id,
    lecturerId,
    titleId,
    facultyId = null,
    programId = null,
    startDate,
    endDate = null,
    actor,
  }: UpdateLecturerTitleParamsArgs) {
    this.id = id
    this.lecturerId = lecturerId
    this.titleId = titleId
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
    this.startDate = startDate
    this.endDate = endDate ?? null
    this.actor = actor
  }

  readonly id: string
  readonly lecturerId: string
  readonly titleId: string
  readonly facultyId: string | null
  readonly programId: string | null
  readonly startDate: string
  readonly endDate: string | null
  readonly actor: AuthzUser
}

/**
 * Use case to update an existing lecturer title assignment
 */
@Injectable()
export class UpdateLecturerTitleUseCase implements PromiseUseCase<
  UpdateLecturerTitleParams,
  LecturerTitle
> {
  constructor(
    private readonly lecturerTitleRepository: LecturerTitleRepository,
    private readonly getLecturerByIdUseCase: GetLecturerByIdUseCase,
    private readonly getTitleByIdUseCase: GetTitleByIdUseCase,
    private readonly checkScopeAccessUseCase: CheckScopeAccessUseCase,
  ) {
    this.logger = new Logger('UpdateLecturerTitleUseCase')
  }

  private readonly logger: Logger

  async execute(
    params: UpdateLecturerTitleParams,
  ): Promise<AppResult<LecturerTitle>> {
    let existingScopeRef: {
      facultyId: string | null
      programId: string | null
    } | null = null

    if (!params.actor.isA(Role.admin)) {
      const existing = await this.lecturerTitleRepository.getById(params.id)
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
          allowProgramAdmin: false,
        }),
      )
      if (existingScope.exception) {
        return AppResult.failed(existingScope.exception)
      }
    }

    this.logger.debug('validating lecturer title update', { params })
    const validation = await validateLecturerTitleAssignment(
      params,
      this.getLecturerByIdUseCase,
      this.getTitleByIdUseCase,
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
          allowProgramAdmin: false,
        }),
      )
      if (targetScope.exception) {
        return AppResult.failed(targetScope.exception)
      }
    }

    this.logger.debug(
      'delegating update lecturer title to LecturerTitleRepository',
      { params },
    )
    return this.lecturerTitleRepository.update(params)
  }
}
