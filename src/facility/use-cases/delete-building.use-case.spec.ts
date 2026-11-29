import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import { DeleteBuildingUseCase } from './delete-building.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('DeleteBuildingUseCase', () => {
  let buildingRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteBuildingUseCase: DeleteBuildingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: BuildingRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteBuildingUseCase,
      ],
    }).compile()

    buildingRepository = moduleRef.get(BuildingRepository)
    deleteBuildingUseCase = moduleRef.get(DeleteBuildingUseCase)
  })

  it('should call BuildingRepository.deleteById once', async () => {
    await deleteBuildingUseCase.execute('building-id')

    expect(buildingRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'building-id',
    )
  })

  it('should return success with null when BuildingRepository.deleteById succeeds', async () => {
    const result = await deleteBuildingUseCase.execute('building-id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when BuildingRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(buildingRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteBuildingUseCase.execute('building-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
