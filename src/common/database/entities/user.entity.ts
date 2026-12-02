import { Column, Entity, Index, OneToMany, type Relation } from 'typeorm'
import { AutoIdTimestamp } from './common.entity.js'
import { User } from '../../../user/entities/user.entity.js'
import { UserRoleDBEntity } from './user-role.entity.js'
import { AuthzUser } from '../../../authz/entities/authz-user.js'

/** Representing single User from database */
@Index('UQ_users_email_active', ['email'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Entity('users')
export class UserDBEntity extends AutoIdTimestamp {
  @Column()
  name: string

  @Column()
  email: string

  @OneToMany(() => UserRoleDBEntity, (userRole) => userRole.user, {
    cascade: ['soft-remove', 'recover'],
  })
  roles: Relation<UserRoleDBEntity[]>

  toDomain(): User {
    return new User({
      id: this.id,
      name: this.name,
      email: this.email,
    })
  }

  toAuthzDomain(): AuthzUser {
    return new AuthzUser({
      id: this.id,
      name: this.name,
      email: this.email,
      roles: (this.roles ?? []).map((it) => it.toDomain()),
    })
  }
}
