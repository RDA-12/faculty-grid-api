import { User, type UserContructor } from '../../user/entities/user.entity.js'
import { Role, type UserRole } from './role.entity.js'

type AuthzUserConstructor = {
  roles: UserRole[]
} & UserContructor

/**
 * Representing single user with their roles
 */
export class AuthzUser extends User {
  constructor({ id, name, email, roles }: AuthzUserConstructor) {
    super({
      id: id,
      name: name,
      email: email,
    })
    this.roles = roles
  }

  readonly roles: UserRole[]

  isA(role: Role): boolean {
    return this.roles.some((it) => it.role === role)
  }

  isAdminFaculty(facultyId?: string): boolean {
    return this.roles.some(
      (it) =>
        it.role === Role.adminFaculty &&
        (facultyId === undefined || it.facultyId === facultyId),
    )
  }

  isAdminProgram(programId?: string): boolean {
    return this.roles.some(
      (it) =>
        it.role === Role.adminProgram &&
        (programId === undefined || it.programId === programId),
    )
  }
}
