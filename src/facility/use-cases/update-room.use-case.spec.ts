import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { UpdateRoomParams, UpdateRoomUseCase } from './update-room.use-case.js'
import { GetBuildingByIdUseCase } from './get-building-by-id.use-case.js'
import { AppException, NotFoundException } from '../../common/app-exception.js'

describe('UpdateRoomUseCase', () => {
  const params = new UpdateRoomParams({
    id: 'room-id',
    buildingId: 'building-id',
    name: 'Room 102',
    type: RoomType.lab,
  })
  const building = new Building({
    id: params.buildingId,
    name: 'Engineering Building A',
  })
  const room = new Room({
    id: params.id,
    buildingId: params.buildingId,
    name: params.name,
    type: params.type,
  })
  let roomRepository: {
    update: ReturnType<typeof vi.fn>
  }
  let getBuildingByIdUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let updateRoomUseCase: UpdateRoomUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: RoomRepository,
          useValue: {
            update: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: GetBuildingByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        UpdateRoomUseCase,
      ],
    }).compile()

    roomRepository = moduleRef.get(RoomRepository)
    getBuildingByIdUseCase = moduleRef.get(GetBuildingByIdUseCase)
    updateRoomUseCase = moduleRef.get(UpdateRoomUseCase)
  })

  it('should call GetBuildingByIdUseCase and RoomRepository.update once', async () => {
    await updateRoomUseCase.execute(params)

    expect(getBuildingByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.buildingId,
    )
    expect(roomRepository.update).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with room when RoomRepository.update succeeds', async () => {
    const result = await updateRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(room))
  })

  it('should fail early without calling RoomRepository.update when building is not found', async () => {
    const e = new NotFoundException(
      `building with ID ${params.buildingId} is not found`,
    )
    vi.spyOn(getBuildingByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await updateRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
    expect(roomRepository.update).not.toHaveBeenCalled()
  })

  it('should return failed with exception when RoomRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(roomRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await updateRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
