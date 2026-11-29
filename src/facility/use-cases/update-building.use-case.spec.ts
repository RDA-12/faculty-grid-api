import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import {
  UpdateBuildingParams,
  UpdateBuildingUseCase,
} from './update-building.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('UpdateBuildingUseCase', () => {
  const params = new UpdateBuildingParams({
    id: 'building-id',
    name: 'Engineering Building B',
  })
  const building = new Building({
    id: params.id,
    name: params.name,
  })
  let buildingRepository: {
    update: ReturnType<typeof vi.fn>
  }
  let updateBuildingUseCase: UpdateBuildingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: BuildingRepository,
          useValue: {
            update: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        UpdateBuildingUseCase,
      ],
    }).compile()

    buildingRepository = moduleRef.get(BuildingRepository)
    updateBuildingUseCase = moduleRef.get(UpdateBuildingUseCase)
  })

  it('should call BuildingRepository.update once', async () => {
    await updateBuildingUseCase.execute(params)

    expect(buildingRepository.update).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with building when BuildingRepository.update succeeds', async () => {
    const result = await updateBuildingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(building))
  })

  it('should return failed with exception when BuildingRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(buildingRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await updateBuildingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
