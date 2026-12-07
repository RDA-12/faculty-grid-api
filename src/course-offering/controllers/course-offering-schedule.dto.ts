import { ApiProperty } from '@nestjs/swagger'
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator'
import type {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../entities/course-offering-schedule.entity.js'
import { PaginationQuery } from '../../common/pagination.js'
import { IsTimeAfter } from '../../common/decorators/is-time-after.decorator.js'

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/
const TIME_ONLY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

export class CreateCourseOfferingScheduleDTO {
  constructor(args?: Partial<CreateCourseOfferingScheduleDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  courseOfferingId: string

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  weekNumber: number

  @ApiProperty({ example: '2026-09-07' })
  @Matches(DATE_ONLY_REGEX, {
    message: 'date must be in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  date: string

  @ApiProperty({ example: '08:00' })
  @Matches(TIME_ONLY_REGEX, {
    message: 'startTime must be in HH:mm format',
  })
  startTime: string

  @ApiProperty({ example: '10:00' })
  @Matches(TIME_ONLY_REGEX, {
    message: 'endTime must be in HH:mm format',
  })
  @IsTimeAfter('startTime', {
    message: 'endTime must be after startTime',
  })
  endTime: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  lecturerId: string

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  roomId?: string | null
}

export class UpdateCourseOfferingScheduleDTO {
  constructor(args?: Partial<UpdateCourseOfferingScheduleDTO>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: '2026-09-14' })
  @Matches(DATE_ONLY_REGEX, {
    message: 'date must be in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  date: string

  @ApiProperty({ example: '08:00' })
  @Matches(TIME_ONLY_REGEX, {
    message: 'startTime must be in HH:mm format',
  })
  startTime: string

  @ApiProperty({ example: '10:00' })
  @Matches(TIME_ONLY_REGEX, {
    message: 'endTime must be in HH:mm format',
  })
  @IsTimeAfter('startTime', {
    message: 'endTime must be after startTime',
  })
  endTime: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  lecturerId: string

  @ApiProperty({
    type: 'string',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  roomId?: string | null
}

export class CourseOfferingScheduleOfferingOut {
  constructor(args?: Required<CourseOfferingScheduleOfferingOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'A1' })
  @IsString()
  name: string

  @ApiProperty()
  @IsString()
  courseId: string

  @ApiProperty({ example: 'Algorithms' })
  @IsString()
  courseName: string

  static fromCourseOfferingScheduleOffering(
    courseOffering: CourseOfferingScheduleOffering,
  ) {
    return new CourseOfferingScheduleOfferingOut(courseOffering)
  }
}

export class CourseOfferingScheduleLecturerOut {
  constructor(args?: Required<CourseOfferingScheduleLecturerOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Dr. Budi Santoso' })
  @IsString()
  displayName: string

  static fromCourseOfferingScheduleLecturer(
    lecturer: CourseOfferingScheduleLecturer,
  ) {
    return new CourseOfferingScheduleLecturerOut(lecturer)
  }
}

export class CourseOfferingScheduleRoomOut {
  constructor(args?: Required<CourseOfferingScheduleRoomOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'R101' })
  @IsString()
  name: string

  static fromCourseOfferingScheduleRoom(room: CourseOfferingScheduleRoom) {
    return new CourseOfferingScheduleRoomOut(room)
  }
}

export class CourseOfferingScheduleOut {
  constructor(args?: Required<CourseOfferingScheduleOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ type: () => CourseOfferingScheduleOfferingOut })
  courseOffering: CourseOfferingScheduleOfferingOut

  @ApiProperty({ example: 1 })
  @IsInt()
  weekNumber: number

  @ApiProperty({ example: '2026-09-07' })
  @IsString()
  date: string

  @ApiProperty({ example: '08:00' })
  @IsString()
  startTime: string

  @ApiProperty({ example: '10:00' })
  @IsString()
  endTime: string

  @ApiProperty({ type: () => CourseOfferingScheduleLecturerOut })
  lecturer: CourseOfferingScheduleLecturerOut

  @ApiProperty({ type: () => CourseOfferingScheduleRoomOut, nullable: true })
  room: CourseOfferingScheduleRoomOut | null

  static fromCourseOfferingSchedule(schedule: CourseOfferingSchedule) {
    return new CourseOfferingScheduleOut({
      id: schedule.id,
      courseOffering:
        CourseOfferingScheduleOfferingOut.fromCourseOfferingScheduleOffering(
          schedule.courseOffering,
        ),
      weekNumber: schedule.weekNumber,
      date: schedule.date,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      lecturer:
        CourseOfferingScheduleLecturerOut.fromCourseOfferingScheduleLecturer(
          schedule.lecturer,
        ),
      room: schedule.room
        ? CourseOfferingScheduleRoomOut.fromCourseOfferingScheduleRoom(
            schedule.room,
          )
        : null,
    })
  }
}

export class CourseOfferingSchedulesQuery extends PaginationQuery {
  constructor(args?: Partial<CourseOfferingSchedulesQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter schedules by course offering ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  courseOfferingId?: string

  @ApiProperty({
    description: 'Filter schedules by term ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  termId?: string

  @ApiProperty({
    description: 'Filter schedules by lecturer ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  lecturerId?: string

  @ApiProperty({
    description: 'Filter schedules by room ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  roomId?: string

  @ApiProperty({
    description: 'Filter schedules from date (inclusive)',
    required: false,
    example: '2026-09-01',
  })
  @IsOptional()
  @Matches(DATE_ONLY_REGEX, {
    message: 'dateFrom must be in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  dateFrom?: string

  @ApiProperty({
    description: 'Filter schedules up to date (inclusive)',
    required: false,
    example: '2026-09-30',
  })
  @IsOptional()
  @Matches(DATE_ONLY_REGEX, {
    message: 'dateTo must be in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  dateTo?: string

  @ApiProperty({
    description:
      'Search schedules by course code/name, course offering name, lecturer name, or room name',
    required: false,
    example: 'Algorithms',
  })
  @IsString()
  @IsOptional()
  search?: string
}
