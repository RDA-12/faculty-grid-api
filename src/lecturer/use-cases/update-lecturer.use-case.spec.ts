import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Lecturer } from '../entities/lecturer.entity.js'
import { Rank, RankType } from '../../employment/entities/rank.entity.js'
import { FunctionalTitle } from '../../employment/entities/functional-title.entity.js'
import { LecturerRepository } from '../repositories/lecturer.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import {
  UpdateLecturerParams,
  UpdateLecturerUseCase,
} from './update-lecturer.use-case.js'

describe('UpdateLecturerUseCase', () => {
  const asnRank = new Rank({
    id: 'asn-rank-id',
    name: 'Penata Muda (III/a)',
    shortName: 'Penda III/a',
    type: RankType.asn,
  })
  const militaryRank = new Rank({
    id: 'military-rank-id',
    name: 'Mayor',
    shortName: 'May',
    type: RankType.military,
  })
  const functionalTitle = new FunctionalTitle({
    id: 'functional-title-id',
    name: 'Lektor',
  })
  const lecturer = new Lecturer({
    id: 'lecturer-id',
    name: 'Budi Santoso',
    displayName: 'Dr. Budi Santoso, S.T., M.T.',
    programId: 'program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: asnRank.id,
    functionalTitleId: functionalTitle.id,
    academicDegree: AcademicDegree.doctorate,
  })

  let lecturerRepository: { update: ReturnType<typeof vi.fn> }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateLecturerUseCase: UpdateLecturerUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: LecturerRepository,
          useValue: {
            update: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: GetRankByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(asnRank)),
          },
        },
        {
          provide: GetFunctionalTitleByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        UpdateLecturerUseCase,
      ],
    }).compile()

    lecturerRepository = moduleRef.get(LecturerRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    updateLecturerUseCase = moduleRef.get(UpdateLecturerUseCase)
  })

  it('should update ASN lecturer when rank type is asn', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should fail with InvalidRequestException when ASN lecturer has null rankId', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: null,
            constraints: ['rankId is required when employmentStatus is asn'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when military lecturer uses asn rank', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'rankId',
            value: asnRank.id,
            constraints: [
              'rank type asn does not match employmentStatus military',
            ],
          }),
        ]),
      ),
    )
  })

  it('should update military lecturer when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should update contract lecturer with null rankId', async () => {
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(lecturerRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(lecturer))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(lecturerRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when LecturerRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(lecturerRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new UpdateLecturerParams({
      id: lecturer.id,
      name: lecturer.name,
      displayName: lecturer.displayName,
      programId: lecturer.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateLecturerUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
