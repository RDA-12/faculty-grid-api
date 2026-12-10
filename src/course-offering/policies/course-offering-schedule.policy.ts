import { Policy } from '@nestjs/authorization'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role } from '../../authz/entities/role.entity.js'

@Policy()
export class CourseOfferingSchedulePolicy {
  create(user: AuthzUser | null) {
    return (
      (user?.isA(Role.admin) ||
        user?.isA(Role.adminFaculty) ||
        user?.isA(Role.adminProgram)) ??
      false
    )
  }

  update(user: AuthzUser | null) {
    return (
      (user?.isA(Role.admin) ||
        user?.isA(Role.adminFaculty) ||
        user?.isA(Role.adminProgram)) ??
      false
    )
  }

  delete(user: AuthzUser | null) {
    return (
      (user?.isA(Role.admin) ||
        user?.isA(Role.adminFaculty) ||
        user?.isA(Role.adminProgram)) ??
      false
    )
  }
}
