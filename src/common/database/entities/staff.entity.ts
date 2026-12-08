import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../../employment/entities/employment.entity.js'
import { Staff } from '../../../staff/entities/staff.entity.js'
import { FacultyDBEntity } from './faculty.entity.js'
import { ProgramDBEntity } from './program.entity.js'
import { RankDBEntity } from './rank.entity.js'
import { FunctionalTitleDBEntity } from './functional-title.entity.js'
import type { CreateStaffParams } from '../../../staff/use-cases/create-staff.use-case.js'

@Entity('staff')
export class StaffDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<StaffDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column()
  name: string

  @Column({ name: 'display_name' })
  displayName: string

  @Column({ name: 'faculty_id', type: 'varchar', nullable: true })
  facultyId: string | null

  @ManyToOne(() => FacultyDBEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'faculty_id' })
  faculty: Relation<FacultyDBEntity | null>

  @Column({ name: 'program_id', type: 'varchar', nullable: true })
  programId: string | null

  @ManyToOne(() => ProgramDBEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'program_id' })
  program: Relation<ProgramDBEntity | null>

  @Column({ name: 'employment_status', type: 'text', enum: EmploymentStatus })
  employmentStatus: EmploymentStatus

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

  toDomain(): Staff {
    return new Staff({
      id: this.id,
      name: this.name,
      displayName: this.displayName,
      facultyId: this.facultyId ?? null,
      programId: this.programId ?? null,
      employmentStatus: this.employmentStatus,
      rankId: this.rankId ?? null,
      functionalTitleId: this.functionalTitleId ?? null,
      academicDegree: this.academicDegree,
    })
  }

  static fromParams(params: CreateStaffParams) {
    return new StaffDBEntity({
      name: params.name,
      displayName: params.displayName,
      facultyId: params.facultyId,
      programId: params.programId,
      employmentStatus: params.employmentStatus,
      rankId: params.rankId,
      functionalTitleId: params.functionalTitleId,
      academicDegree: params.academicDegree,
      createdBy: params.createdBy,
    })
  }
}
