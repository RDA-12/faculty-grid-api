import { CurrentUser } from '@nestjs/authentication'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common'
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger'
import { User } from '../../user/entities/user.entity.js'
import { RequiredPermisson } from '../../authz/decorators/required-permission.decorator.js'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import {
  ApiFailedResponse,
  ApiInvalidRequestResponse,
  ApiSuccessResponse,
} from '../../common/app-response.js'
import { AppResult } from '../../common/app-result.js'
import { PaginatedResult } from '../../common/pagination.js'
import { RoomPolicy } from '../policies/room.policy.js'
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
import {
  CreateRoomDTO,
  RoomOut,
  RoomsQuery,
  UpdateRoomDTO,
} from './room.dto.js'

@ApiTags('Rooms')
@Controller('rooms')
export class RoomController {
  constructor(
    private readonly createRoomUseCase: CreateRoomUseCase,
    private readonly getRoomsUseCase: GetRoomsUseCase,
    private readonly getRoomByIdUseCase: GetRoomByIdUseCase,
    private readonly updateRoomUseCase: UpdateRoomUseCase,
    private readonly deleteRoomUseCase: DeleteRoomUseCase,
  ) {
    this.logger = new Logger('RoomController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 201,
    description: 'Room created successfully',
    model: RoomOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Building cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Room name already exists in this building',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(RoomPolicy, 'create')
  @Post()
  async createRoom(
    @CurrentUser() user: User,
    @Body() body: CreateRoomDTO,
  ): Promise<AppResult<RoomOut>> {
    this.logger.debug('delegating create new room to CreateRoomUseCase', {
      body,
    })
    const result = await this.createRoomUseCase.execute(
      new CreateRoomParams({
        buildingId: body.buildingId,
        name: body.name,
        type: body.type,
        createdBy: user.id,
      }),
    )
    if (result.exception) {
      this.logger.debug('create room failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('room created', { data: result.data })
    return AppResult.success(RoomOut.fromRoom(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Rooms obtained successfully',
    model: RoomOut,
    isArray: true,
  })
  @Anyone()
  @Get()
  async getRooms(
    @CurrentUser() _user: User,
    @Query() query?: RoomsQuery,
  ): Promise<AppResult<PaginatedResult<RoomOut>>> {
    this.logger.debug('delegating get rooms to GetRoomsUseCase', { query })
    const result = await this.getRoomsUseCase.execute(
      new GetRoomsParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get rooms', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('rooms obtained', { data: result.data })
    return AppResult.success(result.data!.mapData((it) => RoomOut.fromRoom(it)))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Room obtained successfully',
    model: RoomOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Room cannot be found',
  })
  @Anyone()
  @Get(':id')
  async getRoomById(
    @CurrentUser() _user: User,
    @Param('id') id: string,
  ): Promise<AppResult<RoomOut>> {
    this.logger.debug('delegating get room by id to GetRoomByIdUseCase', {
      id,
    })
    const result = await this.getRoomByIdUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to get room by id', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('room obtained', { data: result.data })
    return AppResult.success(RoomOut.fromRoom(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Room updated successfully',
    model: RoomOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'Room or building cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Room name already exists in this building',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid data in the body',
  })
  @RequiredPermisson(RoomPolicy, 'update')
  @Put(':id')
  async updateRoom(
    @CurrentUser() _user: User,
    @Param('id') id: string,
    @Body() body: UpdateRoomDTO,
  ): Promise<AppResult<RoomOut>> {
    this.logger.debug('delegating update room to UpdateRoomUseCase', {
      id,
      body,
    })
    const result = await this.updateRoomUseCase.execute(
      new UpdateRoomParams({
        id,
        buildingId: body.buildingId,
        name: body.name,
        type: body.type,
      }),
    )
    if (result.exception) {
      this.logger.debug('update room failed', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('room updated', { data: result.data })
    return AppResult.success(RoomOut.fromRoom(result.data!))
  }

  @ApiNoContentResponse({ description: 'Room successfully deleted' })
  @RequiredPermisson(RoomPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteRoom(@CurrentUser() _user: User, @Param('id') id: string) {
    this.logger.debug('delegating delete room to DeleteRoomUseCase', { id })
    const result = await this.deleteRoomUseCase.execute(id)
    if (result.exception) {
      this.logger.debug('failed to delete room', { error: result.exception })
      return result
    }
    this.logger.debug('room deleted')
  }
}
