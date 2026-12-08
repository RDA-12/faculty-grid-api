import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateCohortDTO {
  constructor(args?: Partial<CreateCohortDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Angkatan 2024' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 2024 })
  @IsInt()
  @Min(1900)
  @Max(2100)
  entryYear: number

  @ApiProperty({
    enum: CohortStatus,
    required: false,
    default: CohortStatus.active,
    example: CohortStatus.active,
  })
  @IsOptional()
  @IsEnum(CohortStatus)
  status?: CohortStatus
}

export class UpdateCohortDTO {
  constructor(args?: Partial<UpdateCohortDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Angkatan 2024' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 2024 })
  @IsInt()
  @Min(1900)
  @Max(2100)
  entryYear: number

  @ApiProperty({
    enum: CohortStatus,
    example: CohortStatus.graduated,
  })
  @IsEnum(CohortStatus)
  status: CohortStatus
}

export class CohortOut {
  constructor(args?: Required<CohortOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Angkatan 2024' })
  @IsString()
  name: string

  @ApiProperty({ example: 2024 })
  @IsInt()
  entryYear: number

  @ApiProperty({
    enum: CohortStatus,
    example: CohortStatus.active,
  })
  @IsEnum(CohortStatus)
  status: CohortStatus

  static fromCohort(cohort: Cohort) {
    return new CohortOut(cohort)
  }
}

export class CohortsQuery extends PaginationQuery {
  constructor(args?: Partial<CohortsQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter cohorts by entry year',
    required: false,
    example: 2024,
  })
  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : Number(value),
  )
  @IsInt()
  @Min(1900)
  @Max(2100)
  @IsOptional()
  entryYear?: number

  @ApiProperty({
    description: 'Filter cohorts by status',
    enum: CohortStatus,
    required: false,
    example: CohortStatus.active,
  })
  @IsEnum(CohortStatus)
  @IsOptional()
  status?: CohortStatus

  @ApiProperty({
    description: 'Filter cohorts by name',
    required: false,
    example: '2024',
  })
  @IsString()
  @IsOptional()
  search?: string
}
