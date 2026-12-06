import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm'
import {
  AutoIdTimestampCreatedBy,
  formatDateOnly,
  formatTimeOnly,
} from './common.entity.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../../../course-offering/entities/course-offering-schedule.entity.js'
import { CourseOfferingDBEntity } from './course-offering.entity.js'
import { LecturerDBEntity } from './lecturer.entity.js'
import { RoomDBEntity } from './room.entity.js'
import type { CreateCourseOfferingScheduleParams } from '../../../course-offering/use-cases/create-course-offering-schedule.use-case.js'

@Entity('course_offering_schedules')
@Index(
  'UQ_course_offering_schedules_offering_week_active',
  ['courseOfferingId', 'weekNumber'],
  {
    unique: true,
    where: '"deleted_at" IS NULL',
  },
)
@Index('IDX_course_offering_schedules_date_room', ['date', 'roomId'])
@Index('IDX_course_offering_schedules_date_lecturer', ['date', 'lecturerId'])
export class CourseOfferingScheduleDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<CourseOfferingScheduleDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column({ name: 'course_offering_id' })
  courseOfferingId: string

  @ManyToOne(() => CourseOfferingDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'course_offering_id' })
  courseOffering: Relation<CourseOfferingDBEntity>

  @Column({ name: 'week_number', type: 'int' })
  weekNumber: number

  @Column({ type: 'date' })
  date: string

  @Column({ name: 'start_time', type: 'time' })
  startTime: string

  @Column({ name: 'end_time', type: 'time' })
  endTime: string

  @Column({ name: 'lecturer_id' })
  lecturerId: string

  @ManyToOne(() => LecturerDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'lecturer_id' })
  lecturer: Relation<LecturerDBEntity>

  @Column({ name: 'room_id', type: 'varchar', nullable: true })
  roomId: string | null

  @ManyToOne(() => RoomDBEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'room_id' })
  room: Relation<RoomDBEntity | null>

  toDomain(): CourseOfferingSchedule {
    return new CourseOfferingSchedule({
      id: this.id,
      courseOffering: new CourseOfferingScheduleOffering({
        id: this.courseOfferingId,
        name: this.courseOffering.name,
        courseId: this.courseOffering.courseId,
        courseName: this.courseOffering.course.name,
      }),
      weekNumber: this.weekNumber,
      date: formatDateOnly(this.date),
      startTime: formatTimeOnly(this.startTime),
      endTime: formatTimeOnly(this.endTime),
      lecturer: new CourseOfferingScheduleLecturer({
        id: this.lecturerId,
        displayName: this.lecturer.displayName,
      }),
      room: this.room
        ? new CourseOfferingScheduleRoom({
            id: this.room.id,
            name: this.room.name,
          })
        : null,
    })
  }

  static fromParams(params: CreateCourseOfferingScheduleParams) {
    return new CourseOfferingScheduleDBEntity({
      courseOfferingId: params.courseOfferingId,
      weekNumber: params.weekNumber,
      date: params.date,
      startTime: params.startTime,
      endTime: params.endTime,
      lecturerId: params.lecturerId,
      roomId: params.roomId ?? null,
      createdBy: params.createdBy,
    })
  }
}
