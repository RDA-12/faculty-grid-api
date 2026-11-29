import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { BuildingDBEntity } from '../../common/database/entities/building.entity.js'
import { RoomDBEntity } from '../../common/database/entities/room.entity.js'
import { RoomType } from '../entities/room.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { BuildingRepository } from './building.repository.js'
import { Building } from '../entities/building.entity.js'
import { CreateBuildingParams } from '../use-cases/create-building.use-case.js'
import { GetBuildingsParams } from '../use-cases/get-buildings.use-case.js'
import { UpdateBuildingParams } from '../use-cases/update-building.use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('BuildingRepository', () => {
  let params: CreateBuildingParams
  let userDb: UserDBEntity
  let dataSource: DataSource
  let buildingRepository: BuildingRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        BuildingRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'name'
    insertUserDb.email = 'email'
    userDb = await dataSource.manager.save(insertUserDb)

    buildingRepository = moduleRef.get(BuildingRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      if (['users'].includes(entity.tableName)) continue
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateBuildingParams({
        name: 'Engineering Building A',
        createdBy: userDb.id,
      })
    })

    it('should return and save correct building', async () => {
      const result = await buildingRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
      })

      const row = await dataSource.manager.findOneBy(BuildingDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should return AlreadyExistsException when name already exists', async () => {
      await buildingRepository.save(params)
      const result = await buildingRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `building with name ${params.name} already exists`,
          ),
        ),
      )
    })

    it('should allow re-creating name after soft delete', async () => {
      const first = await buildingRepository.save(params)
      await buildingRepository.deleteById(first.data!.id)

      const second = await buildingRepository.save(params)

      expect(second.exception).toBeNull()
      expect(second.data).toMatchObject({
        name: params.name,
      })
    })

    it('should return failed with NotFoundException when user is not found', async () => {
      const result = await buildingRepository.save(
        new CreateBuildingParams({
          name: params.name,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('user with ID not-found is not found'),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: Building[] = []

    beforeEach(async () => {
      const newData: Building[] = []
      for (let i = 0; i < 5; i++) {
        const buildingInsertDb = new BuildingDBEntity()
        buildingInsertDb.name = `Building ${i}`
        buildingInsertDb.createdBy = userDb.id
        buildingInsertDb.createdAt = new Date(2026, 11, 1 + i)
        const buildingDb = await dataSource.manager.save(buildingInsertDb)
        newData.unshift(buildingDb.toDomain())
      }
      expected = newData
    })

    it('should return correct buildings', async () => {
      const result = await buildingRepository.getAll()

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 5,
            }),
          }),
        ),
      )
    })

    it('should return correct paginated buildings', async () => {
      const result = await buildingRepository.getAll(
        new Pagination({ page: 2, pageSize: 1 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[1]],
            pagination: new PaginationResult({
              page: 2,
              pageSize: 1,
              total: 5,
            }),
          }),
        ),
      )
    })

    it('should return correct filtered buildings by search matching name', async () => {
      const result = await buildingRepository.getAll(
        new GetBuildingsParams({ search: 'Building 0' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[4]],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 1,
            }),
          }),
        ),
      )
    })
  })

  describe('getById', () => {
    let savedBuilding: BuildingDBEntity

    beforeEach(async () => {
      savedBuilding = await dataSource.manager.save(
        new BuildingDBEntity({
          name: 'Engineering Building A',
          createdBy: userDb.id,
        }),
      )
    })

    it('should return building when found', async () => {
      const result = await buildingRepository.getById(savedBuilding.id)

      expect(result).toStrictEqual(AppResult.success(savedBuilding.toDomain()))
    })

    it('should return NotFoundException when building is not found', async () => {
      const result = await buildingRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('building with ID not-found is not found'),
        ),
      )
    })
  })

  describe('update', () => {
    let savedBuilding: BuildingDBEntity
    let otherBuilding: BuildingDBEntity

    beforeEach(async () => {
      savedBuilding = await dataSource.manager.save(
        new BuildingDBEntity({
          name: 'Engineering Building A',
          createdBy: userDb.id,
        }),
      )
      otherBuilding = await dataSource.manager.save(
        new BuildingDBEntity({
          name: 'Engineering Building B',
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated building', async () => {
      const result = await buildingRepository.update(
        new UpdateBuildingParams({
          id: savedBuilding.id,
          name: 'Science Center',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Building({
            id: savedBuilding.id,
            name: 'Science Center',
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(BuildingDBEntity, {
        id: savedBuilding.id,
      })
      expect(row?.name).toBe('Science Center')
    })

    it('should allow updating own record with same name', async () => {
      const result = await buildingRepository.update(
        new UpdateBuildingParams({
          id: savedBuilding.id,
          name: savedBuilding.name,
        }),
      )

      expect(result).toStrictEqual(AppResult.success(savedBuilding.toDomain()))
    })

    it('should return AlreadyExistsException when updating to duplicate name', async () => {
      const result = await buildingRepository.update(
        new UpdateBuildingParams({
          id: savedBuilding.id,
          name: otherBuilding.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `building with name ${otherBuilding.name} already exists`,
          ),
        ),
      )
    })

    it('should return NotFoundException when building is not found', async () => {
      const result = await buildingRepository.update(
        new UpdateBuildingParams({
          id: 'not-found',
          name: 'Science Center',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('building with ID not-found is not found'),
        ),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: BuildingDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new BuildingDBEntity({
          name: 'Engineering Building A',
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct building', async () => {
      const result = await buildingRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(BuildingDBEntity, {
        id: toBeDeleted.id,
      })
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(BuildingDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should soft remove its rooms too', async () => {
      const roomDb = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: toBeDeleted.id,
          name: 'Room 101',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )

      await buildingRepository.deleteById(toBeDeleted.id)

      const activeRooms = await dataSource.manager.find(RoomDBEntity)
      expect(activeRooms).toHaveLength(0)

      const deletedRoom = await dataSource.manager.findOne(RoomDBEntity, {
        where: { id: roomDb.id },
        withDeleted: true,
      })
      expect(deletedRoom).not.toBeNull()
      expect(deletedRoom?.deletedAt).not.toBeNull()
    })

    it('should return success when deleting non-existing building', async () => {
      const result = await buildingRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
