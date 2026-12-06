import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString } from 'class-validator'
import type {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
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

  @ApiProperty({ example: 'A2' })
  @IsString()
  @IsNotEmpty()
  name: string
}

export class CourseOfferingCourseOut {
  constructor(args?: Required<CourseOfferingCourseOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Algorithms' })
  @IsString()
  name: string

  static fromCourseOfferingCourse(course: CourseOfferingCourse) {
    return new CourseOfferingCourseOut(course)
  }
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

  @ApiProperty({ type: () => CourseOfferingCourseOut })
  course: CourseOfferingCourseOut

  @ApiProperty({ example: 'A1' })
  @IsString()
  name: string

  static fromCourseOffering(courseOffering: CourseOffering) {
    return new CourseOfferingOut({
      id: courseOffering.id,
      termId: courseOffering.termId,
      course: CourseOfferingCourseOut.fromCourseOfferingCourse(
        courseOffering.course,
      ),
      name: courseOffering.name,
    })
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
    description: 'Filter course offerings by name',
    required: false,
    example: 'A1',
  })
  @IsString()
  @IsOptional()
  search?: string
}
