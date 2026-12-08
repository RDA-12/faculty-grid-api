import {
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import type { EmploymentStatus } from '../../employment/entities/employment.entity.js'
import { validateEmploymentReferences } from '../../employment/use-cases/employment-validation.helper.js'
import type { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import type { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import { LecturerType } from '../entities/lecturer.entity.js'

type LecturerReferenceParams = {
  type: LecturerType
  programId: string | null
  employmentStatus: EmploymentStatus | null
  rankId: string | null
  functionalTitleId: string | null
}

/**
 * Validates lecturer type constraints (internal requires program and employment status,
 * guest must have none of program, employment status, and rank) and employment references
 */
export async function validateLecturerReferences(
  params: LecturerReferenceParams,
  getRankByIdUseCase: GetRankByIdUseCase,
  getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
): Promise<AppResult<null>> {
  const errors: InvalidRequestError[] = []

  if (params.type === LecturerType.internal) {
    if (params.programId === null) {
      errors.push(
        new InvalidRequestError({
          property: 'programId',
          value: params.programId,
          constraints: ['programId is required for internal lecturer'],
        }),
      )
    }
    if (params.employmentStatus === null) {
      errors.push(
        new InvalidRequestError({
          property: 'employmentStatus',
          value: params.employmentStatus,
          constraints: ['employmentStatus is required for internal lecturer'],
        }),
      )
    }
  } else {
    if (params.programId !== null) {
      errors.push(
        new InvalidRequestError({
          property: 'programId',
          value: params.programId,
          constraints: ['programId must be null for guest lecturer'],
        }),
      )
    }
    if (params.employmentStatus !== null) {
      errors.push(
        new InvalidRequestError({
          property: 'employmentStatus',
          value: params.employmentStatus,
          constraints: ['employmentStatus must be null for guest lecturer'],
        }),
      )
    }
    if (params.rankId !== null) {
      errors.push(
        new InvalidRequestError({
          property: 'rankId',
          value: params.rankId,
          constraints: ['rankId must be null for guest lecturer'],
        }),
      )
    }
  }

  if (errors.length > 0) {
    return AppResult.failed(new InvalidRequestException(errors))
  }

  return validateEmploymentReferences(
    params,
    getRankByIdUseCase,
    getFunctionalTitleByIdUseCase,
  )
}
