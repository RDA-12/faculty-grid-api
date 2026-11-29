import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import {
  CreateBuildingParams,
  CreateBuildingUseCase,
} from './create-building.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('CreateBuildingUseCase', () => {
  const params = new CreateBuildingParams({
    name: 'Engineering Building A',
    createdBy: 'createdBy',
  })
  const building = new Building({
    id: 'id',
    name: params.name,
  })
  let buildingRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let createBuildingUseCase: CreateBuildingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: BuildingRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        CreateBuildingUseCase,
      ],
    }).compile()

    buildingRepository = moduleRef.get(BuildingRepository)
    createBuildingUseCase = moduleRef.get(CreateBuildingUseCase)
  })

  it('should call BuildingRepository.save once', async () => {
    await createBuildingUseCase.execute(params)

    expect(buildingRepository.save).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with building when BuildingRepository.save succeeds', async () => {
    const result = await createBuildingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(building))
  })

  it('should return failed with exception when BuildingRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(buildingRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await createBuildingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
