import { ApiProperty } from '@nestjs/swagger'
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Staff } from '../entities/staff.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateStaffDTO {
  constructor(args?: Partial<CreateStaffDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({
    description: 'Staff name including academic or military titles',
    example: 'Budi Santoso, S.Kom.',
  })
  @IsString()
  @IsNotEmpty()
  displayName: string

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Optional faculty ID for faculty-scoped staff; cannot be combined with programId',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  facultyId?: string | null

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Optional program ID for program-scoped staff; cannot be combined with facultyId',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  programId?: string | null

  @ApiProperty({ enum: EmploymentStatus, example: EmploymentStatus.asn })
  @IsEnum(EmploymentStatus)
  employmentStatus: EmploymentStatus

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Required when employmentStatus is asn or military (must match rank type); optional for contract',
  })
  @ValidateIf(
    (o: CreateStaffDTO) =>
      o.employmentStatus === EmploymentStatus.asn ||
      o.employmentStatus === EmploymentStatus.military ||
      (o.rankId !== undefined && o.rankId !== null),
  )
  @IsString()
  @IsNotEmpty()
  rankId?: string | null

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  functionalTitleId?: string | null

  @ApiProperty({ enum: AcademicDegree, example: AcademicDegree.bachelor })
  @IsEnum(AcademicDegree)
  academicDegree: AcademicDegree
}

export class UpdateStaffDTO {
  constructor(args?: Partial<UpdateStaffDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({
    description: 'Staff name including academic or military titles',
    example: 'Budi Santoso, S.Kom.',
  })
  @IsString()
  @IsNotEmpty()
  displayName: string

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Optional faculty ID for faculty-scoped staff; cannot be combined with programId',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  facultyId?: string | null

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Optional program ID for program-scoped staff; cannot be combined with facultyId',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  programId?: string | null

  @ApiProperty({ enum: EmploymentStatus, example: EmploymentStatus.asn })
  @IsEnum(EmploymentStatus)
  employmentStatus: EmploymentStatus

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
    description:
      'Required when employmentStatus is asn or military (must match rank type); optional for contract',
  })
  @ValidateIf(
    (o: UpdateStaffDTO) =>
      o.employmentStatus === EmploymentStatus.asn ||
      o.employmentStatus === EmploymentStatus.military ||
      (o.rankId !== undefined && o.rankId !== null),
  )
  @IsString()
  @IsNotEmpty()
  rankId?: string | null

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  functionalTitleId?: string | null

  @ApiProperty({ enum: AcademicDegree, example: AcademicDegree.bachelor })
  @IsEnum(AcademicDegree)
  academicDegree: AcademicDegree
}

export class StaffOut {
  constructor(args?: Required<StaffOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  name: string

  @ApiProperty({ example: 'Budi Santoso, S.Kom.' })
  @IsString()
  displayName: string

  @ApiProperty({
    type: 'string',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  facultyId: string | null

  @ApiProperty({
    type: 'string',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  programId: string | null

  @ApiProperty({ enum: EmploymentStatus, example: EmploymentStatus.asn })
  @IsEnum(EmploymentStatus)
  employmentStatus: EmploymentStatus

  @ApiProperty({
    type: 'string',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  rankId: string | null

  @ApiProperty({
    type: 'string',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  functionalTitleId: string | null

  @ApiProperty({ enum: AcademicDegree, example: AcademicDegree.bachelor })
  @IsEnum(AcademicDegree)
  academicDegree: AcademicDegree

  static fromStaff(staff: Staff) {
    return new StaffOut(staff)
  }
}

export class StaffQuery extends PaginationQuery {
  constructor(args?: Partial<StaffQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter staff by faculty ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  facultyId?: string

  @ApiProperty({
    description: 'Filter staff by program ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  programId?: string

  @ApiProperty({
    description: 'Filter staff by employment status',
    enum: EmploymentStatus,
    required: false,
    example: EmploymentStatus.asn,
  })
  @IsEnum(EmploymentStatus)
  @IsOptional()
  employmentStatus?: EmploymentStatus

  @ApiProperty({
    description: 'Filter staff by rank ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  rankId?: string

  @ApiProperty({
    description: 'Filter staff by functional title ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  functionalTitleId?: string

  @ApiProperty({
    description: 'Filter staff by academic degree',
    enum: AcademicDegree,
    required: false,
    example: AcademicDegree.bachelor,
  })
  @IsEnum(AcademicDegree)
  @IsOptional()
  academicDegree?: AcademicDegree

  @ApiProperty({
    description: 'Filter staff by name or displayName',
    required: false,
    example: 'Budi',
  })
  @IsString()
  @IsOptional()
  search?: string
}
