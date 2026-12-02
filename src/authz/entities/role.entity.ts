export enum Role {
  admin = 'admin',
  adminFaculty = 'admin-faculty',
  adminProgram = 'admin-program',
}

type UserRoleConstructor = {
  role: Role
  facultyId?: string | null
  programId?: string | null
}

export class UserRole {
  constructor({
    role,
    facultyId = null,
    programId = null,
  }: UserRoleConstructor) {
    this.role = role
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
  }

  readonly role: Role
  readonly facultyId: string | null
  readonly programId: string | null
}

type UserRolesContructor = {
  userId: string
  roles: UserRole[]
}

export class UserRoles {
  constructor({ userId, roles }: UserRolesContructor) {
    this.userId = userId
    this.roles = roles
  }

  readonly userId: string

  /** List of role the user have  */
  readonly roles: UserRole[]
}
