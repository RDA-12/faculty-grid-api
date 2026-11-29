import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { User } from '../../user/entities/user.entity.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { RoomController } from './room.controller.js'
import {
  CreateRoomDTO,
  RoomOut,
  RoomsQuery,
  UpdateRoomDTO,
} from './room.dto.js'
import {
  CreateRoomParams,
  CreateRoomUseCase,
} from '../use-cases/create-room.use-case.js'
import {
  GetRoomsParams,
  GetRoomsUseCase,
} from '../use-cases/get-rooms.use-case.js'
import { GetRoomByIdUseCase } from '../use-cases/get-room-by-id.use-case.js'
import {
  UpdateRoomParams,
  UpdateRoomUseCase,
} from '../use-cases/update-room.use-case.js'
import { DeleteRoomUseCase } from '../use-cases/delete-room.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('RoomController', () => {
  const user = new User({
    id: 'user-id',
    name: 'name',
    email: 'email',
  })
  const room = new Room({
    id: 'room-id',
    buildingId: 'building-id',
    name: 'Room 101',
    type: RoomType.classroom,
  })
  const paginatedResult = new PaginatedResult({
    data: [room],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const roomOut = RoomOut.fromRoom(room)
  let createRoomUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRoomsUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRoomByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateRoomUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteRoomUseCase: { execute: ReturnType<typeof vi.fn> }
  let roomController: RoomController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomController],
      providers: [
        {
          provide: CreateRoomUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: GetRoomsUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetRoomByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: UpdateRoomUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: DeleteRoomUseCase,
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

    createRoomUseCase = moduleRef.get(CreateRoomUseCase)
    getRoomsUseCase = moduleRef.get(GetRoomsUseCase)
    getRoomByIdUseCase = moduleRef.get(GetRoomByIdUseCase)
    updateRoomUseCase = moduleRef.get(UpdateRoomUseCase)
    deleteRoomUseCase = moduleRef.get(DeleteRoomUseCase)

    roomController = moduleRef.get(RoomController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createRoom', () => {
    const createRequest = new CreateRoomDTO({
      buildingId: 'building-id',
      name: 'Room 101',
      type: RoomType.classroom,
    })
    const params = new CreateRoomParams({
      buildingId: createRequest.buildingId,
      name: createRequest.name,
      type: createRequest.type,
      createdBy: user.id,
    })

    it('calls CreateRoomUseCase once', async () => {
      await roomController.createRoom(user, createRequest)

      expect(createRoomUseCase.execute).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return RoomOut when CreateRoomUseCase succeeds', async () => {
      const result = await roomController.createRoom(user, createRequest)

      expect(result).toStrictEqual(AppResult.success(roomOut))
    })

    it('should return failed when CreateRoomUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createRoomUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await roomController.createRoom(user, createRequest)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getRooms', () => {
    it('calls GetRoomsUseCase once with defaults', async () => {
      await roomController.getRooms(user)

      expect(getRoomsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetRoomsParams({}),
      )
    })

    it('calls GetRoomsUseCase once with pagination and filters', async () => {
      const query = new RoomsQuery({
        page: 2,
        pageSize: 5,
        buildingId: 'building-id',
        type: RoomType.lab,
        search: 'Room',
      })

      await roomController.getRooms(user, query)

      expect(getRoomsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetRoomsParams({
          page: 2,
          pageSize: 5,
          buildingId: 'building-id',
          type: RoomType.lab,
          search: 'Room',
        }),
      )
    })

    it('should return paginated RoomOut when GetRoomsUseCase succeeds', async () => {
      const result = await roomController.getRooms(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) => RoomOut.fromRoom(it)),
        ),
      )
    })

    it('should return failed when GetRoomsUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getRoomsUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await roomController.getRooms(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getRoomById', () => {
    it('calls GetRoomByIdUseCase once', async () => {
      await roomController.getRoomById(user, 'room-id')

      expect(getRoomByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'room-id',
      )
    })

    it('should return RoomOut when GetRoomByIdUseCase succeeds', async () => {
      const result = await roomController.getRoomById(user, 'room-id')

      expect(result).toStrictEqual(AppResult.success(roomOut))
    })

    it('should return failed when GetRoomByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getRoomByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await roomController.getRoomById(user, 'room-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateRoom', () => {
    const updateRequest = new UpdateRoomDTO({
      buildingId: 'building-id',
      name: 'Room 102',
      type: RoomType.lab,
    })
    const params = new UpdateRoomParams({
      id: 'room-id',
      buildingId: updateRequest.buildingId,
      name: updateRequest.name,
      type: updateRequest.type,
    })

    it('calls UpdateRoomUseCase once', async () => {
      await roomController.updateRoom(user, 'room-id', updateRequest)

      expect(updateRoomUseCase.execute).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return RoomOut when UpdateRoomUseCase succeeds', async () => {
      const result = await roomController.updateRoom(
        user,
        'room-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.success(roomOut))
    })

    it('should return failed when UpdateRoomUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateRoomUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await roomController.updateRoom(
        user,
        'room-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteRoom', () => {
    it('calls DeleteRoomUseCase once', async () => {
      await roomController.deleteRoom(user, 'room-id')

      expect(deleteRoomUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'room-id',
      )
    })

    it('should return undefined when DeleteRoomUseCase succeeds', async () => {
      const result = await roomController.deleteRoom(user, 'room-id')

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteRoomUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteRoomUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await roomController.deleteRoom(user, 'room-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
