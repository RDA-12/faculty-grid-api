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
import { Staff } from '../entities/staff.entity.js'
import { Rank, RankType } from '../../employment/entities/rank.entity.js'
import { FunctionalTitle } from '../../employment/entities/functional-title.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { GetRankByIdUseCase } from '../../employment/use-cases/get-rank-by-id.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../../employment/use-cases/get-functional-title-by-id.use-case.js'
import {
  UpdateStaffParams,
  UpdateStaffUseCase,
} from './update-staff.use-case.js'

describe('UpdateStaffUseCase', () => {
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
    name: 'Pranata Komputer',
  })
  const staff = new Staff({
    id: 'staff-id',
    name: 'Budi Santoso',
    displayName: 'Budi Santoso, S.Kom.',
    facultyId: null,
    programId: 'program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: asnRank.id,
    functionalTitleId: functionalTitle.id,
    academicDegree: AcademicDegree.bachelor,
  })

  let staffRepository: { update: ReturnType<typeof vi.fn> }
  let getRankByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateStaffUseCase: UpdateStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            update: vi.fn().mockResolvedValue(AppResult.success(staff)),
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
        UpdateStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    getRankByIdUseCase = moduleRef.get(GetRankByIdUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    updateStaffUseCase = moduleRef.get(UpdateStaffUseCase)
  })

  it('should update ASN staff when rank type is asn', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      functionalTitleId: functionalTitle.id,
      academicDegree: AcademicDegree.bachelor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should fail with InvalidRequestException when both facultyId and programId are set', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.bachelor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new InvalidRequestException([
          new InvalidRequestError({
            property: 'programId',
            value: 'program-id',
            constraints: ['facultyId and programId cannot both be set'],
          }),
        ]),
      ),
    )
  })

  it('should fail with InvalidRequestException when ASN staff has null rankId', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.asn,
      rankId: null,
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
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

  it('should fail with InvalidRequestException when military staff uses asn rank', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.military,
      rankId: asnRank.id,
      academicDegree: AcademicDegree.master,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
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

  it('should update military staff when rank type is military', async () => {
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(militaryRank),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      facultyId: 'faculty-id',
      employmentStatus: EmploymentStatus.military,
      rankId: militaryRank.id,
      academicDegree: AcademicDegree.master,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should update contract staff with null rankId', async () => {
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      academicDegree: AcademicDegree.bachelor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(getRankByIdUseCase.execute).not.toHaveBeenCalled()
    expect(staffRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should propagate NotFoundException when rankId does not exist', async () => {
    const notFound = new NotFoundException('rank not found')
    vi.spyOn(getRankByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      employmentStatus: EmploymentStatus.asn,
      rankId: 'missing-rank',
      academicDegree: AcademicDegree.bachelor,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should propagate NotFoundException when functionalTitleId does not exist', async () => {
    const notFound = new NotFoundException('functional title not found')
    vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      functionalTitleId: 'missing-functional-title',
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(staffRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(notFound))
  })

  it('should return failed when StaffRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const params = new UpdateStaffParams({
      id: staff.id,
      name: staff.name,
      displayName: staff.displayName,
      programId: staff.programId,
      employmentStatus: EmploymentStatus.contract,
      academicDegree: AcademicDegree.doctorate,
    })

    const result = await updateStaffUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
