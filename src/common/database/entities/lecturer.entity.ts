import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../../employment/entities/employment.entity.js'
import {
  Lecturer,
  LecturerType,
} from '../../../lecturer/entities/lecturer.entity.js'
import { ProgramDBEntity } from './program.entity.js'
import { RankDBEntity } from './rank.entity.js'
import { FunctionalTitleDBEntity } from './functional-title.entity.js'
import type { CreateLecturerParams } from '../../../lecturer/use-cases/create-lecturer.use-case.js'

@Entity('lecturers')
@Check(
  'CHK_lecturers_type_program',
  `("type" = 'internal' AND "program_id" IS NOT NULL) OR ("type" = 'guest' AND "program_id" IS NULL)`,
)
@Check(
  'CHK_lecturers_type_employment',
  `("type" = 'internal' AND "employment_status" IS NOT NULL) OR ("type" = 'guest' AND "employment_status" IS NULL AND "rank_id" IS NULL)`,
)
export class LecturerDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<LecturerDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column({ type: 'text', enum: LecturerType, default: LecturerType.internal })
  type: LecturerType

  @Column()
  name: string

  @Column({ name: 'display_name' })
  displayName: string

  @Column({ name: 'program_id', type: 'varchar', nullable: true })
  programId: string | null

  @ManyToOne(() => ProgramDBEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'program_id' })
  program: Relation<ProgramDBEntity | null>

  @Column({
    name: 'employment_status',
    type: 'text',
    enum: EmploymentStatus,
    nullable: true,
  })
  employmentStatus: EmploymentStatus | null

  @Column({ name: 'rank_id', type: 'varchar', nullable: true })
  rankId: string | null

  @ManyToOne(() => RankDBEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'rank_id' })
  rank: Relation<RankDBEntity | null>

  @Column({ name: 'functional_title_id', type: 'varchar', nullable: true })
  functionalTitleId: string | null

  @ManyToOne(() => FunctionalTitleDBEntity, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'functional_title_id' })
  functionalTitle: Relation<FunctionalTitleDBEntity | null>

  @Column({ name: 'academic_degree', type: 'text', enum: AcademicDegree })
  academicDegree: AcademicDegree

  toDomain(): Lecturer {
    return new Lecturer({
      id: this.id,
      type: this.type,
      name: this.name,
      displayName: this.displayName,
      programId: this.programId ?? null,
      employmentStatus: this.employmentStatus ?? null,
      rankId: this.rankId ?? null,
      functionalTitleId: this.functionalTitleId ?? null,
      academicDegree: this.academicDegree,
    })
  }

  static fromParams(params: CreateLecturerParams) {
    return new LecturerDBEntity({
      type: params.type,
      name: params.name,
      displayName: params.displayName,
      programId: params.programId,
      employmentStatus: params.employmentStatus,
      rankId: params.rankId,
      functionalTitleId: params.functionalTitleId,
      academicDegree: params.academicDegree,
      createdBy: params.createdBy,
    })
  }
}
