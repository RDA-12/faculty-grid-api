import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { GetRoomByIdUseCase } from './get-room-by-id.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('GetRoomByIdUseCase', () => {
  const room = new Room({
    id: 'room-id',
    buildingId: 'building-id',
    name: 'Room 101',
    type: RoomType.classroom,
  })
  let roomRepository: {
    getById: ReturnType<typeof vi.fn>
  }
  let getRoomByIdUseCase: GetRoomByIdUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: RoomRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        GetRoomByIdUseCase,
      ],
    }).compile()

    roomRepository = moduleRef.get(RoomRepository)
    getRoomByIdUseCase = moduleRef.get(GetRoomByIdUseCase)
  })

  it('should call RoomRepository.getById once', async () => {
    await getRoomByIdUseCase.execute('room-id')

    expect(roomRepository.getById).toHaveBeenCalledExactlyOnceWith('room-id')
  })

  it('should return success with room when RoomRepository.getById succeeds', async () => {
    const result = await getRoomByIdUseCase.execute('room-id')

    expect(result).toStrictEqual(AppResult.success(room))
  })

  it('should return failed with exception when RoomRepository.getById fails', async () => {
    const e = AppException.test()
    vi.spyOn(roomRepository, 'getById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await getRoomByIdUseCase.execute('room-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
