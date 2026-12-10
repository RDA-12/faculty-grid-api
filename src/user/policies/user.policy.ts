import { Policy } from '@nestjs/authorization'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'

@Policy()
export class UserPolicy {
  update(user: AuthzUser | null) {
    return (user?.isA(Role.admin) || user?.isA(Role.adminFaculty)) ?? false
  }

  delete(user: AuthzUser | null) {
    return (user?.isA(Role.admin) || user?.isA(Role.adminFaculty)) ?? false
  }
}
