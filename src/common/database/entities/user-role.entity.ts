import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm'
import { AutoIdTimestamp } from './common.entity.js'
import { UserDBEntity } from './user.entity.js'
import { Role, UserRole } from '../../../authz/entities/role.entity.js'
import { FacultyDBEntity } from './faculty.entity.js'
import { ProgramDBEntity } from './program.entity.js'

/**
 * Representing single role a user have in database
 */
@Index('UQ_user_roles_user_role_active', ['userId', 'role'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Entity('user_roles')
export class UserRoleDBEntity extends AutoIdTimestamp {
  @Index()
  @ManyToOne(() => UserDBEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<UserDBEntity>

  @Column({ name: 'user_id' })
  userId: string

  @Column({ type: 'text', enum: Role })
  role: Role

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

  toDomain(): UserRole {
    return new UserRole({
      role: this.role,
      facultyId: this.facultyId ?? null,
      programId: this.programId ?? null,
    })
  }
}
