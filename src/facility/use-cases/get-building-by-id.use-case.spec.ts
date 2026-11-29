import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import { GetBuildingByIdUseCase } from './get-building-by-id.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('GetBuildingByIdUseCase', () => {
  const building = new Building({
    id: 'building-id',
    name: 'Engineering Building A',
  })
  let buildingRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getBuildingByIdUseCase: GetBuildingByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: BuildingRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        GetBuildingByIdUseCase,
      ],
    }).compile()

    buildingRepository = moduleRef.get(BuildingRepository)
    getBuildingByIdUseCase = moduleRef.get(GetBuildingByIdUseCase)
  })

  it('should call BuildingRepository.getById once', async () => {
    await getBuildingByIdUseCase.execute('building-id')

    expect(buildingRepository.getById).toHaveBeenCalledExactlyOnceWith(
      'building-id',
    )
  })

  it('should return success with building when BuildingRepository.getById succeeds', async () => {
    const result = await getBuildingByIdUseCase.execute('building-id')

    expect(result).toStrictEqual(AppResult.success(building))
  })

  it('should return failed with exception when BuildingRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(buildingRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getBuildingByIdUseCase.execute('building-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
