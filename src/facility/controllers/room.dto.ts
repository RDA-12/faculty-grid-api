import { ApiProperty } from '@nestjs/swagger'
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { Room, RoomType } from '../entities/room.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateRoomDTO {
  constructor(args?: Partial<CreateRoomDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  buildingId: string

  @ApiProperty({ example: 'Room 101' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({
    enum: RoomType,
    example: RoomType.classroom,
  })
  @IsEnum(RoomType)
  type: RoomType
}

export class UpdateRoomDTO {
  constructor(args?: Partial<UpdateRoomDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  buildingId: string

  @ApiProperty({ example: 'Room 102' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({
    enum: RoomType,
    example: RoomType.lab,
  })
  @IsEnum(RoomType)
  type: RoomType
}

export class RoomOut {
  constructor(args?: Required<RoomOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty()
  @IsString()
  buildingId: string

  @ApiProperty({ example: 'Room 101' })
  @IsString()
  name: string

  @ApiProperty({
    enum: RoomType,
    example: RoomType.classroom,
  })
  @IsEnum(RoomType)
  type: RoomType

  static fromRoom(room: Room) {
    return new RoomOut(room)
  }
}

export class RoomsQuery extends PaginationQuery {
  constructor(args?: Partial<RoomsQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter rooms by building ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  buildingId?: string

  @ApiProperty({
    description: 'Filter rooms by type',
    enum: RoomType,
    required: false,
    example: RoomType.classroom,
  })
  @IsEnum(RoomType)
  @IsOptional()
  type?: RoomType

  @ApiProperty({
    description: 'Filter rooms by name',
    required: false,
    example: 'Room 101',
  })
  @IsString()
  @IsOptional()
  search?: string
}
