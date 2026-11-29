import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { Building } from '../entities/building.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateBuildingDTO {
  constructor(args?: Partial<CreateBuildingDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Engineering Building A' })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class UpdateBuildingDTO {
  constructor(args?: Partial<UpdateBuildingDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Engineering Building B' })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class BuildingOut {
  constructor(args?: Required<BuildingOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Engineering Building A' })
  @IsString()
  name: string

  static fromBuilding(building: Building) {
    return new BuildingOut(building)
  }
}

export class BuildingsQuery extends PaginationQuery {
  constructor(args?: Partial<BuildingsQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter buildings by name',
    required: false,
    example: 'Engineering',
  })
  @IsString()
  @IsOptional()
  search?: string
}
