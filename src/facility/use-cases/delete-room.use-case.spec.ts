import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { DeleteRoomUseCase } from './delete-room.use-case.js'
import { AppException } from '../../common/app-exception.js'

describe('DeleteRoomUseCase', () => {
  let roomRepository: {
    deleteById: ReturnType<typeof vi.fn>
  }
  let deleteRoomUseCase: DeleteRoomUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: RoomRepository,
          useValue: {
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteRoomUseCase,
      ],
    }).compile()

    roomRepository = moduleRef.get(RoomRepository)
    deleteRoomUseCase = moduleRef.get(DeleteRoomUseCase)
  })

  it('should call RoomRepository.deleteById once', async () => {
    await deleteRoomUseCase.execute('room-id')

    expect(roomRepository.deleteById).toHaveBeenCalledExactlyOnceWith('room-id')
  })

  it('should return success with null when RoomRepository.deleteById succeeds', async () => {
    const result = await deleteRoomUseCase.execute('room-id')

    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when RoomRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(roomRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteRoomUseCase.execute('room-id')

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
