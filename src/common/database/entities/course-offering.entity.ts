import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import { CourseOffering } from '../../../course-offering/entities/course-offering.entity.js'
import { TermDBEntity } from './term.entity.js'
import { CourseDBEntity } from './course.entity.js'
import { RoomDBEntity } from './room.entity.js'
import type { CreateCourseOfferingParams } from '../../../course-offering/use-cases/create-course-offering.use-case.js'

@Entity('course_offerings')
@Index(
  'UQ_course_offerings_term_course_name_active',
  ['termId', 'courseId', 'name'],
  {
    unique: true,
    where: '"deleted_at" IS NULL',
  },
)
export class CourseOfferingDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<CourseOfferingDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column({ name: 'term_id' })
  termId: string

  @ManyToOne(() => TermDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'term_id' })
  term: Relation<TermDBEntity>

  @Column({ name: 'course_id' })
  courseId: string

  @ManyToOne(() => CourseDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'course_id' })
  course: Relation<CourseDBEntity>

  @Column({ name: 'room_id' })
  roomId: string

  @ManyToOne(() => RoomDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'room_id' })
  room: Relation<RoomDBEntity>

  @Column()
  name: string

  toDomain(): CourseOffering {
    return new CourseOffering({
      id: this.id,
      termId: this.termId,
      courseId: this.courseId,
      roomId: this.roomId,
      name: this.name,
    })
  }

  static fromParams(params: CreateCourseOfferingParams) {
    return new CourseOfferingDBEntity({
      termId: params.termId,
      courseId: params.courseId,
      roomId: params.roomId,
      name: params.name,
      createdBy: params.createdBy,
    })
  }
}
