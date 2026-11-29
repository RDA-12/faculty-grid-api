import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { CourseOffering } from '../entities/course-offering.entity.js'
import { PaginationQuery } from '../../common/pagination.js'

export class CreateCourseOfferingDTO {
  constructor(args?: Partial<CreateCourseOfferingDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  termId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  courseId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  roomId: string

  @ApiProperty({ example: 'A1' })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class UpdateCourseOfferingDTO {
  constructor(args?: Partial<UpdateCourseOfferingDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  termId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  courseId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  roomId: string

  @ApiProperty({ example: 'A2' })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class CourseOfferingOut {
  constructor(args?: Required<CourseOfferingOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty()
  @IsString()
  termId: string

  @ApiProperty()
  @IsString()
  courseId: string

  @ApiProperty()
  @IsString()
  roomId: string

  @ApiProperty({ example: 'A1' })
  @IsString()
  name: string

  static fromCourseOffering(courseOffering: CourseOffering) {
    return new CourseOfferingOut(courseOffering)
  }
}

export class CourseOfferingsQuery extends PaginationQuery {
  constructor(args?: Partial<CourseOfferingsQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter course offerings by term ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  termId?: string

  @ApiProperty({
    description: 'Filter course offerings by course ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  courseId?: string

  @ApiProperty({
    description: 'Filter course offerings by room ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  roomId?: string

  @ApiProperty({
    description: 'Filter course offerings by name',
    required: false,
    example: 'A1',
  })
  @IsString()
  @IsOptional()
  search?: string
}
