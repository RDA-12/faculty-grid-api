import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { GetStaffByIdUseCase } from './get-staff-by-id.use-case.js'

describe('GetStaffByIdUseCase', () => {
  const staff = new Staff({
    id: 'id',
    name: 'Budi Santoso',
    displayName: 'Budi Santoso, S.Kom.',
    facultyId: 'faculty-id',
    programId: null,
    employmentStatus: EmploymentStatus.asn,
    rankId: 'rank-id',
    functionalTitleId: 'functional-title-id',
    academicDegree: AcademicDegree.bachelor,
  })
  let staffRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getStaffByIdUseCase: GetStaffByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(staff)),
          },
        },
        GetStaffByIdUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    getStaffByIdUseCase = moduleRef.get(GetStaffByIdUseCase)
  })

  it('should call StaffRepository.getById once', async () => {
    await getStaffByIdUseCase.execute('id')

    expect(staffRepository.getById).toHaveBeenCalledExactlyOnceWith('id')
  })

  it('should return success with staff when StaffRepository.getById succeeds', async () => {
    const result = await getStaffByIdUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.success(staff))
  })

  it('should return failed with exception when StaffRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getStaffByIdUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
