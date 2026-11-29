import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { BuildingRepository } from '../repositories/building.repository.js'
import {
  GetBuildingsParams,
  GetBuildingsUseCase,
} from './get-buildings.use-case.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('GetBuildingsUseCase', () => {
  const building = new Building({
    id: 'id',
    name: 'Engineering Building A',
  })
  const paginatedResult = new PaginatedResult({
    data: [building],
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })
  let buildingRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getBuildingsUseCase: GetBuildingsUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: BuildingRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        GetBuildingsUseCase,
      ],
    }).compile()

    buildingRepository = moduleRef.get(BuildingRepository)
    getBuildingsUseCase = moduleRef.get(GetBuildingsUseCase)
  })

  it('should call BuildingRepository.getAll once with params', async () => {
    const params = new GetBuildingsParams({
      page: 2,
      pageSize: 5,
      search: 'Engineering',
    })

    await getBuildingsUseCase.execute(params)

    expect(buildingRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should call BuildingRepository.getAll once with undefined when omitted', async () => {
    await getBuildingsUseCase.execute()

    expect(buildingRepository.getAll).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('should return success with paginated buildings when BuildingRepository.getAll succeeds', async () => {
    const result = await getBuildingsUseCase.execute(new GetBuildingsParams({}))

    expect(result).toStrictEqual(AppResult.success(paginatedResult))
  })

  it('should return failed with exception when BuildingRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(buildingRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getBuildingsUseCase.execute(new GetBuildingsParams({}))

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
