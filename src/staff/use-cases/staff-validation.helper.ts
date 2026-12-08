import {
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import type { EmploymentStatus } from '../../employment/entities/employment.entity.js'
import { validateEmploymentReferences } from '../../employment/use-cases/employment-validation.helper.js'
import type { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import type { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'

type StaffReferenceParams = {
  facultyId: string | null
  programId: string | null
  employmentStatus: EmploymentStatus
  rankId: string | null
  functionalTitleId: string | null
}

/**
 * Validates staff org-unit scope and employment references
 */
export async function validateStaffReferences(
  params: StaffReferenceParams,
  getRankByIdUseCase: GetRankByIdUseCase,
  getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
): Promise<AppResult<null>> {
  if (params.facultyId && params.programId) {
    return AppResult.failed(
      new InvalidRequestException([
        new InvalidRequestError({
          property: 'programId',
          value: params.programId,
          constraints: ['facultyId and programId cannot both be set'],
        }),
      ]),
    )
  }

  return validateEmploymentReferences(
    params,
    getRankByIdUseCase,
    getFunctionalTitleByIdUseCase,
  )
}
