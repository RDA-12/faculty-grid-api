import {
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { EmploymentStatus } from '../entities/employment.entity.js'
import { RankType } from '../entities/rank.entity.js'
import type { GetRankByIdUseCase } from './get-rank-by-id.use-case.js'
import type { GetFunctionalTitleByIdUseCase } from './get-functional-title-by-id.use-case.js'

type EmploymentReferenceParams = {
  employmentStatus: EmploymentStatus | null
  rankId: string | null
  functionalTitleId: string | null
}

/**
 * Validates rank and functional title constraints against employmentStatus
 */
export async function validateEmploymentReferences(
  params: EmploymentReferenceParams,
  getRankByIdUseCase: GetRankByIdUseCase,
  getFunctionalTitleByIdUseCase: GetFunctionalTitleByIdUseCase,
): Promise<AppResult<null>> {
  const requiresRank =
    params.employmentStatus === EmploymentStatus.asn ||
    params.employmentStatus === EmploymentStatus.military

  if (requiresRank && !params.rankId) {
    return AppResult.failed(
      new InvalidRequestException([
        new InvalidRequestError({
          property: 'rankId',
          value: params.rankId,
          constraints: [
            `rankId is required when employmentStatus is ${params.employmentStatus}`,
          ],
        }),
      ]),
    )
  }

  if (params.rankId) {
    const rankResult = await getRankByIdUseCase.execute(params.rankId)
    if (rankResult.exception) {
      return AppResult.failed(rankResult.exception)
    }
    const rank = rankResult.data!
    const typeMatches =
      (params.employmentStatus === EmploymentStatus.asn &&
        rank.type === RankType.asn) ||
      (params.employmentStatus === EmploymentStatus.military &&
        rank.type === RankType.military) ||
      params.employmentStatus === EmploymentStatus.contract

    if (!typeMatches) {
      return AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: params.rankId,
            constraints: [
              `rank type ${rank.type} does not match employmentStatus ${params.employmentStatus}`,
            ],
          }),
        ]),
      )
    }
  }

  if (params.functionalTitleId) {
    const functionalTitleResult = await getFunctionalTitleByIdUseCase.execute(
      params.functionalTitleId,
    )
    if (functionalTitleResult.exception) {
      return AppResult.failed(functionalTitleResult.exception)
    }
  }

  return AppResult.success(null)
}
