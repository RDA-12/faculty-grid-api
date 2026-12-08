import {
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { EmploymentStatus } from '../../employment/entities/employment.entity.js'
import { FunctionalTitle } from '../../employment/entities/functional-title.entity.js'
import { Rank, RankType } from '../../employment/entities/rank.entity.js'
import type { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import type { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { LecturerType } from '../entities/lecturer.entity.js'
import { validateLecturerReferences } from './lecturer-validation.helper.js'

describe('validateLecturerReferences', () => {
  const asnRank = new Rank({
    id: 'asn-rank-id',
    name: 'Penata Muda (III/a)',
    shortName: 'Penda III/a',
    type: RankType.asn,
  })
  const functionalTitle = new FunctionalTitle({
    id: 'functional-title-id',
    name: 'Lektor',
  })

  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }

  const validate = (params: Parameters<typeof validateLecturerReferences>[0]) =>
    validateLecturerReferences(
      params,
      getRankByIdUseCase as unknown as GetRankByIdUseCase,
      getFunctionalTitleByIdUseCase as unknown as GetFunctionalTitleByIdUseCase,
    )

  beforeEach(() => {
    getRankByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(asnRank)),
    }
    getFunctionalTitleByIdUseCase = {
      execute: vi.fn().mockResolvedValue(AppResult.success(functionalTitle)),
    }
  })

  it('should succeed for internal lecturer with program, employment status, and matching rank', async () => {
    const result = await validate({
      type: LecturerType.internal,
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
    })

    expect(getRankByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      asnRank.id,
    )
    expect(
      getFunctionalTitleByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith(functionalTitle.id)
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should fail when internal lecturer has null programId and employmentStatus', async () => {
    const result = await validate({
      type: LecturerType.internal,
      programId: null,
      employmentStatus: null,
      rankId: null,
      functionalTitleId: null,
    })

    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: null,
            constraints: ['programId is required for internal lecturer'],
          }),
          new InvalidRequestError({
            property: 'employmentStatus',
            value: null,
            constraints: ['employmentStatus is required for internal lecturer'],
          }),
        ]),
      ),
    )
  })

  it('should succeed for guest lecturer without program, employment status, and rank', async () => {
    const result = await validate({
      type: LecturerType.guest,
      programId: null,
      employmentStatus: null,
      rankId: null,
      functionalTitleId: null,
    })

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(getFunctionalTitleByIdUseCase.execute).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should check functional title existence for guest lecturer', async () => {
    const notFound = new NotFoundException('functional title not found')
    getFunctionalTitleByIdUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(notFound),
    )

    const result = await validate({
      type: LecturerType.guest,
      programId: null,
      employmentStatus: null,
      rankId: null,
      functionalTitleId: 'missing-functional-title',
    })

    expect(
      getFunctionalTitleByIdUseCase.execute,
    ).toHaveBeenCalledExactlyOnceWith('missing-functional-title')
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should fail for guest lecturer with programId, employmentStatus, and rankId without looking up rank', async () => {
    const result = await validate({
      type: LecturerType.guest,
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: null,
    })

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: 'program-id',
            constraints: ['programId must be null for guest lecturer'],
          }),
          new InvalidRequestError({
            property: 'employmentStatus',
            value: EmploymentStatus.asn,
            constraints: ['employmentStatus must be null for guest lecturer'],
          }),
          new InvalidRequestError({
            property: 'rankId',
            value: asnRank.id,
            constraints: ['rankId must be null for guest lecturer'],
          }),
        ]),
      ),
    )
  })
})
