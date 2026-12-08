import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { StaffRepository } from '../repositories/staff.repository.js'
import { DeleteStaffUseCase } from './delete-staff.use-case.js'

describe('DeleteStaffUseCase', () => {
  let staffRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteStaffUseCase: DeleteStaffUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: StaffRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteStaffUseCase,
      ],
    }).compile()

    staffRepository = moduleRef.get(StaffRepository)
    deleteStaffUseCase = moduleRef.get(DeleteStaffUseCase)
  })

  it('should call StaffRepository.deleteById once', async () => {
    await deleteStaffUseCase.execute('id')

    expect(staffRepository.deleteById).toHaveBeenCalledExactlyOnceWith('id')
  })

  it('should return success when StaffRepository.deleteById succeeds', async () => {
    const result = await deleteStaffUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when StaffRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(staffRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteStaffUseCase.execute('id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
