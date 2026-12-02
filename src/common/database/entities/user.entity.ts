import { Column, Entity, OneToMany, type Relation } from 'typeorm'
import { AutoIdTimestamp } from './common.entity.js'
import { User } from '../../../user/entities/user.entity.js'
import { UserRoleDBEntity } from './user-role.entity.js'
import { AuthzUser } from '../../../authz/entities/authz-user.js'

/** Representing single User from database */
@Entity('users')
export class UserDBEntity extends AutoIdTimestamp {
  @Column()
  name: string

  @Column({ unique: true })
  email: string

  @OneToMany(() => UserRoleDBEntity, (userRole) => userRole.user)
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
