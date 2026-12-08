import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { GetStaffParams, GetStaffUseCase } from './get-staff.use-case.js'

describe('GetStaffUseCase', () => {
  const staffList = Array.from({ length: 5 }, (_, index) => {
    return new Staff({
      id: `${index}`,
      name: `Staff ${index}`,
      displayName: `Staff ${index}, S.Kom.`,
      facultyId: null,
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: 'rank-id',
      functionalTitleId: null,
      academicDegree: AcademicDegree.bachelor,
    })
  })
  const paginated = new PaginatedResult({
    data: staffList,
    pagination: new PaginationResult({
      page: 1,
      pageSize: 10,
      total: 5,
    }),
  })
  let staffRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getStaffUseCase: GetStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            getAll: vi.fn().mockResolvedValue(AppResult.success(paginated)),
          },
        },
        GetStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    getStaffUseCase = moduleRef.get(GetStaffUseCase)
  })

  it('should call StaffRepository.getAll once', async () => {
    const params = new Pagination({})
    await getStaffUseCase.execute(params)

    expect(staffRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should call StaffRepository.getAll once with filters', async () => {
    const params = new GetStaffParams({
      facultyId: 'faculty-id',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.military,
      search: 'Budi',
    })
    await getStaffUseCase.execute(params)

    expect(staffRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with staff when StaffRepository.getAll succeeds', async () => {
    const result = await getStaffUseCase.execute()

    expect(result).toStrictEqual(AppResult.success(paginated))
  })

  it('should return failed with exception when StaffRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getStaffUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
