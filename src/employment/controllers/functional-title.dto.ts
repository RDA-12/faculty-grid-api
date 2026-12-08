import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateFunctionalTitleDTO {
  constructor(args?: Partial<CreateFunctionalTitleDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Name of the functional title',
    example: 'Lektor',
  })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class UpdateFunctionalTitleDTO {
  constructor(args?: Partial<UpdateFunctionalTitleDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Name of the functional title',
    example: 'Lektor',
  })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class FunctionalTitleOut {
  constructor(args?: Required<FunctionalTitleOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty()
  @IsString()
  name: string

  static fromFunctionalTitle(functionalTitle: FunctionalTitle) {
    return new FunctionalTitleOut(functionalTitle)
  }
}

export class FunctionalTitlesQuery extends PaginationQuery {
  constructor(args?: Partial<FunctionalTitlesQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter functional title by its name',
    required: false,
  })
  @IsString()
  @IsOptional()
  search?: string
}
