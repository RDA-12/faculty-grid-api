import { Policy } from '@nestjs/authorization'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'

@Policy()
export class LecturerTitlePolicy {
  private canManage(user: AuthzUser | null) {
    return (user?.isA(Role.admin) || user?.isA(Role.adminFaculty)) ?? false
  }

  create(user: AuthzUser | null) {
    return this.canManage(user)
  }

  update(user: AuthzUser | null) {
    return this.canManage(user)
  }

  delete(user: AuthzUser | null) {
    return this.canManage(user)
  }
}
