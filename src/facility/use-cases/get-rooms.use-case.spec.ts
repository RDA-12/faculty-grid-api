import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { GetRoomsParams, GetRoomsUseCase } from './get-rooms.use-case.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('GetRoomsUseCase', () => {
  const room = new Room({
    id: 'id',
    buildingId: 'building-id',
    name: 'Room 101',
    type: RoomType.classroom,
  })
  const paginatedResult = new PaginatedResult({
    data: [room],
    pagination: new PaginationResult({
      total: 1,
      page: 1,
      pageSize: 10,
    }),
  })
  let roomRepository: {
    getAll: ReturnType<typeof vi.fn>
  }
  let getRoomsUseCase: GetRoomsUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: RoomRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        GetRoomsUseCase,
      ],
    }).compile()

    roomRepository = moduleRef.get(RoomRepository)
    getRoomsUseCase = moduleRef.get(GetRoomsUseCase)
  })

  it('should call RoomRepository.getAll once with params', async () => {
    const params = new GetRoomsParams({
      page: 2,
      pageSize: 5,
      buildingId: 'building-id',
      type: RoomType.lab,
      search: '101',
    })

    await getRoomsUseCase.execute(params)

    expect(roomRepository.getAll).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should call RoomRepository.getAll once with undefined when omitted', async () => {
    await getRoomsUseCase.execute()

    expect(roomRepository.getAll).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('should return success with paginated rooms when RoomRepository.getAll succeeds', async () => {
    const result = await getRoomsUseCase.execute(new GetRoomsParams({}))

    expect(result).toStrictEqual(AppResult.success(paginatedResult))
  })

  it('should return failed with exception when RoomRepository.getAll fails', async () => {
    const e = AppException.test()
    vi.spyOn(roomRepository, 'getAll').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getRoomsUseCase.execute(new GetRoomsParams({}))

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
