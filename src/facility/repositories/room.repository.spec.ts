import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { BuildingDBEntity } from '../../common/database/entities/building.entity.js'
import { RoomDBEntity } from '../../common/database/entities/room.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { RoomRepository } from './room.repository.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { CreateRoomParams } from '../use-cases/create-room.use-case.js'
import { GetRoomsParams } from '../use-cases/get-rooms.use-case.js'
import { UpdateRoomParams } from '../use-cases/update-room.use-case.js'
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

describe('RoomRepository', () => {
  let params: CreateRoomParams
  let userDb: UserDBEntity
  let buildingDb: BuildingDBEntity
  let secondBuildingDb: BuildingDBEntity
  let dataSource: DataSource
  let roomRepository: RoomRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        RoomRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'name'
    insertUserDb.email = 'email'
    userDb = await dataSource.manager.save(insertUserDb)

    roomRepository = moduleRef.get(RoomRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      if (['users'].includes(entity.tableName)) continue
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }

    buildingDb = await dataSource.manager.save(
      new BuildingDBEntity({
        name: 'Engineering Building A',
        createdBy: userDb.id,
      }),
    )
    secondBuildingDb = await dataSource.manager.save(
      new BuildingDBEntity({
        name: 'Science Center',
        createdBy: userDb.id,
      }),
    )
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateRoomParams({
        buildingId: buildingDb.id,
        name: 'Room 101',
        type: RoomType.classroom,
        createdBy: userDb.id,
      })
    })

    it('should return and save correct room', async () => {
      const result = await roomRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        buildingId: params.buildingId,
        name: params.name,
        type: params.type,
      })

      const row = await dataSource.manager.findOneBy(RoomDBEntity, {
        id: result.data!.id,
      })
      expect(row?.buildingId).toBe(params.buildingId)
      expect(row?.name).toBe(params.name)
      expect(row?.type).toBe(params.type)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should allow same name in different buildings', async () => {
      await roomRepository.save(params)
      const result = await roomRepository.save(
        new CreateRoomParams({
          buildingId: secondBuildingDb.id,
          name: params.name,
          type: RoomType.lab,
          createdBy: userDb.id,
        }),
      )

      expect(result.data).toMatchObject({
        buildingId: secondBuildingDb.id,
        name: params.name,
        type: RoomType.lab,
      })
    })

    it('should return AlreadyExistsException when (buildingId, name) already exists', async () => {
      await roomRepository.save(params)
      const result = await roomRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `room with name ${params.name} already exists in building ${params.buildingId}`,
          ),
        ),
      )
    })

    it('should allow re-creating (buildingId, name) after soft delete', async () => {
      const first = await roomRepository.save(params)
      await roomRepository.deleteById(first.data!.id)

      const second = await roomRepository.save(params)

      expect(second.exception).toBeNull()
      expect(second.data).toMatchObject({
        buildingId: params.buildingId,
        name: params.name,
        type: params.type,
      })
    })

    it('should return failed with NotFoundException when building is not found', async () => {
      const result = await roomRepository.save(
        new CreateRoomParams({
          buildingId: 'not-found',
          name: params.name,
          type: params.type,
          createdBy: userDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            `building with ID not-found or user with ID ${userDb.id} is not found`,
          ),
        ),
      )
    })

    it('should return failed with NotFoundException when user is not found', async () => {
      const result = await roomRepository.save(
        new CreateRoomParams({
          buildingId: params.buildingId,
          name: params.name,
          type: params.type,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            `building with ID ${params.buildingId} or user with ID not-found is not found`,
          ),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: Room[] = []

    beforeEach(async () => {
      const newData: Room[] = []
      const types = [
        RoomType.classroom,
        RoomType.lab,
        RoomType.auditorium,
        RoomType.office,
        RoomType.general,
      ]
      for (let i = 0; i < 5; i++) {
        const roomInsertDb = new RoomDBEntity()
        roomInsertDb.buildingId =
          i % 2 === 0 ? buildingDb.id : secondBuildingDb.id
        roomInsertDb.name = `Room ${i}`
        roomInsertDb.type = types[i]
        roomInsertDb.createdBy = userDb.id
        roomInsertDb.createdAt = new Date(2026, 11, 1 + i)
        const roomDb = await dataSource.manager.save(roomInsertDb)
        newData.unshift(roomDb.toDomain())
      }
      expected = newData
    })

    it('should return correct rooms', async () => {
      const result = await roomRepository.getAll()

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

    it('should return correct paginated rooms', async () => {
      const result = await roomRepository.getAll(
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

    it('should return correct filtered rooms by buildingId', async () => {
      const result = await roomRepository.getAll(
        new GetRoomsParams({ buildingId: secondBuildingDb.id }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected.filter(
              (it) => it.buildingId === secondBuildingDb.id,
            ),
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 2,
            }),
          }),
        ),
      )
    })

    it('should return correct filtered rooms by type', async () => {
      const result = await roomRepository.getAll(
        new GetRoomsParams({ type: RoomType.auditorium }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected.filter((it) => it.type === RoomType.auditorium),
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 1,
            }),
          }),
        ),
      )
    })

    it('should return correct filtered rooms by search matching name', async () => {
      const result = await roomRepository.getAll(
        new GetRoomsParams({ search: 'Room 0' }),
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
    let savedRoom: RoomDBEntity

    beforeEach(async () => {
      savedRoom = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'Room 101',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return room when found', async () => {
      const result = await roomRepository.getById(savedRoom.id)

      expect(result).toStrictEqual(AppResult.success(savedRoom.toDomain()))
    })

    it('should return NotFoundException when room is not found', async () => {
      const result = await roomRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('room with ID not-found is not found'),
        ),
      )
    })
  })

  describe('update', () => {
    let savedRoom: RoomDBEntity
    let otherRoom: RoomDBEntity

    beforeEach(async () => {
      savedRoom = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'Room 101',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )
      otherRoom = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'Room 102',
          type: RoomType.lab,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated room', async () => {
      const result = await roomRepository.update(
        new UpdateRoomParams({
          id: savedRoom.id,
          buildingId: secondBuildingDb.id,
          name: 'Lab 201',
          type: RoomType.lab,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Room({
            id: savedRoom.id,
            buildingId: secondBuildingDb.id,
            name: 'Lab 201',
            type: RoomType.lab,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(RoomDBEntity, {
        id: savedRoom.id,
      })
      expect(row?.buildingId).toBe(secondBuildingDb.id)
      expect(row?.name).toBe('Lab 201')
      expect(row?.type).toBe(RoomType.lab)
    })

    it('should allow updating own record with same name', async () => {
      const result = await roomRepository.update(
        new UpdateRoomParams({
          id: savedRoom.id,
          buildingId: savedRoom.buildingId,
          name: savedRoom.name,
          type: RoomType.office,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Room({
            id: savedRoom.id,
            buildingId: savedRoom.buildingId,
            name: savedRoom.name,
            type: RoomType.office,
          }),
        ),
      )
    })

    it('should return AlreadyExistsException when updating to duplicate (buildingId, name)', async () => {
      const result = await roomRepository.update(
        new UpdateRoomParams({
          id: savedRoom.id,
          buildingId: otherRoom.buildingId,
          name: otherRoom.name,
          type: RoomType.classroom,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `room with name ${otherRoom.name} already exists in building ${otherRoom.buildingId}`,
          ),
        ),
      )
    })

    it('should return NotFoundException when room is not found', async () => {
      const result = await roomRepository.update(
        new UpdateRoomParams({
          id: 'not-found',
          buildingId: buildingDb.id,
          name: 'Room 999',
          type: RoomType.general,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('room with ID not-found is not found'),
        ),
      )
    })

    it('should return NotFoundException when building is not found', async () => {
      const result = await roomRepository.update(
        new UpdateRoomParams({
          id: savedRoom.id,
          buildingId: 'not-found',
          name: 'Room 999',
          type: RoomType.general,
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
    let toBeDeleted: RoomDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'Room 101',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct room', async () => {
      const result = await roomRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(RoomDBEntity, {
        id: toBeDeleted.id,
      })
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(RoomDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should return success when deleting non-existing room', async () => {
      const result = await roomRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
