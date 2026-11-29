import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { User } from '../../user/entities/user.entity.js'
import { Building } from '../entities/building.entity.js'
import { BuildingController } from './building.controller.js'
import {
  BuildingOut,
  BuildingsQuery,
  CreateBuildingDTO,
  UpdateBuildingDTO,
} from './building.dto.js'
import {
  CreateBuildingParams,
  CreateBuildingUseCase,
} from '../use-cases/create-building.use-case.js'
import {
  GetBuildingsParams,
  GetBuildingsUseCase,
} from '../use-cases/get-buildings.use-case.js'
import { GetBuildingByIdUseCase } from '../use-cases/get-building-by-id.use-case.js'
import {
  UpdateBuildingParams,
  UpdateBuildingUseCase,
} from '../use-cases/update-building.use-case.js'
import { DeleteBuildingUseCase } from '../use-cases/delete-building.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('BuildingController', () => {
  const user = new User({
    id: 'user-id',
    name: 'name',
    email: 'email',
  })
  const building = new Building({
    id: 'building-id',
    name: 'Engineering Building A',
  })
  const paginatedResult = new PaginatedResult({
    data: [building],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const buildingOut = BuildingOut.fromBuilding(building)
  let createBuildingUseCase: { execute: ReturnType<typeof vi.fn> }
  let getBuildingsUseCase: { execute: ReturnType<typeof vi.fn> }
  let getBuildingByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateBuildingUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteBuildingUseCase: { execute: ReturnType<typeof vi.fn> }
  let buildingController: BuildingController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BuildingController],
      providers: [
        {
          provide: CreateBuildingUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        {
          provide: GetBuildingsUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetBuildingByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        {
          provide: UpdateBuildingUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        {
          provide: DeleteBuildingUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: ConfigService,
          useValue: {},
        },
      ],
    }).compile()

    createBuildingUseCase = moduleRef.get(CreateBuildingUseCase)
    getBuildingsUseCase = moduleRef.get(GetBuildingsUseCase)
    getBuildingByIdUseCase = moduleRef.get(GetBuildingByIdUseCase)
    updateBuildingUseCase = moduleRef.get(UpdateBuildingUseCase)
    deleteBuildingUseCase = moduleRef.get(DeleteBuildingUseCase)

    buildingController = moduleRef.get(BuildingController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createBuilding', () => {
    const createRequest = new CreateBuildingDTO({
      name: 'Engineering Building A',
    })
    const params = new CreateBuildingParams({
      name: createRequest.name,
      createdBy: user.id,
    })

    it('calls CreateBuildingUseCase once', async () => {
      await buildingController.createBuilding(user, createRequest)

      expect(createBuildingUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('should return BuildingOut when CreateBuildingUseCase succeeds', async () => {
      const result = await buildingController.createBuilding(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.success(buildingOut))
    })

    it('should return failed when CreateBuildingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createBuildingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await buildingController.createBuilding(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getBuildings', () => {
    it('calls GetBuildingsUseCase once with defaults', async () => {
      await buildingController.getBuildings(user)

      expect(getBuildingsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetBuildingsParams({}),
      )
    })

    it('calls GetBuildingsUseCase once with pagination and search', async () => {
      const query = new BuildingsQuery({
        page: 2,
        pageSize: 5,
        search: 'Engineering',
      })

      await buildingController.getBuildings(user, query)

      expect(getBuildingsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetBuildingsParams({
          page: 2,
          pageSize: 5,
          search: 'Engineering',
        }),
      )
    })

    it('should return paginated BuildingOut when GetBuildingsUseCase succeeds', async () => {
      const result = await buildingController.getBuildings(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) => BuildingOut.fromBuilding(it)),
        ),
      )
    })

    it('should return failed when GetBuildingsUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getBuildingsUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await buildingController.getBuildings(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getBuildingById', () => {
    it('calls GetBuildingByIdUseCase once', async () => {
      await buildingController.getBuildingById(user, 'building-id')

      expect(getBuildingByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'building-id',
      )
    })

    it('should return BuildingOut when GetBuildingByIdUseCase succeeds', async () => {
      const result = await buildingController.getBuildingById(
        user,
        'building-id',
      )

      expect(result).toStrictEqual(AppResult.success(buildingOut))
    })

    it('should return failed when GetBuildingByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getBuildingByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await buildingController.getBuildingById(
        user,
        'building-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateBuilding', () => {
    const updateRequest = new UpdateBuildingDTO({
      name: 'Engineering Building B',
    })
    const params = new UpdateBuildingParams({
      id: 'building-id',
      name: updateRequest.name,
    })

    it('calls UpdateBuildingUseCase once', async () => {
      await buildingController.updateBuilding(
        user,
        'building-id',
        updateRequest,
      )

      expect(updateBuildingUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('should return BuildingOut when UpdateBuildingUseCase succeeds', async () => {
      const result = await buildingController.updateBuilding(
        user,
        'building-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.success(buildingOut))
    })

    it('should return failed when UpdateBuildingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateBuildingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await buildingController.updateBuilding(
        user,
        'building-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteBuilding', () => {
    it('calls DeleteBuildingUseCase once', async () => {
      await buildingController.deleteBuilding(user, 'building-id')

      expect(deleteBuildingUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'building-id',
      )
    })

    it('should return undefined when DeleteBuildingUseCase succeeds', async () => {
      const result = await buildingController.deleteBuilding(
        user,
        'building-id',
      )

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteBuildingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteBuildingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await buildingController.deleteBuilding(
        user,
        'building-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
