import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { Building } from '../entities/building.entity.js'
import { Room, RoomType } from '../entities/room.entity.js'
import { RoomRepository } from '../repositories/room.repository.js'
import { CreateRoomParams, CreateRoomUseCase } from './create-room.use-case.js'
import { GetBuildingByIdUseCase } from './get-building-by-id.use-case.js'
import { AppException, NotFoundException } from '../../common/app-exception.js'

describe('CreateRoomUseCase', () => {
  const params = new CreateRoomParams({
    buildingId: 'building-id',
    name: 'Room 101',
    type: RoomType.classroom,
    createdBy: 'createdBy',
  })
  const building = new Building({
    id: params.buildingId,
    name: 'Engineering Building A',
  })
  const room = new Room({
    id: 'id',
    buildingId: params.buildingId,
    name: params.name,
    type: params.type,
  })
  let roomRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let getBuildingByIdUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let createRoomUseCase: CreateRoomUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: RoomRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        {
          provide: GetBuildingByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(building)),
          },
        },
        CreateRoomUseCase,
      ],
    }).compile()

    roomRepository = moduleRef.get(RoomRepository)
    getBuildingByIdUseCase = moduleRef.get(GetBuildingByIdUseCase)
    createRoomUseCase = moduleRef.get(CreateRoomUseCase)
  })

  it('should call GetBuildingByIdUseCase and RoomRepository.save once', async () => {
    await createRoomUseCase.execute(params)

    expect(getBuildingByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.buildingId,
    )
    expect(roomRepository.save).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with room when RoomRepository.save succeeds', async () => {
    const result = await createRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(room))
  })

  it('should fail early without calling RoomRepository.save when building is not found', async () => {
    const e = new NotFoundException(
      `building with ID ${params.buildingId} is not found`,
    )
    vi.spyOn(getBuildingByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await createRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
    expect(roomRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed with exception when RoomRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(roomRepository, 'save').mockResolvedValueOnce(AppResult.failed(e))
    const result = await createRoomUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
