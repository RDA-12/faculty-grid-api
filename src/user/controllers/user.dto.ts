import { ApiProperty } from '@nestjs/swagger'
import { IsEnum, IsOptional, IsString } from 'class-validator'
import type { User } from '../entities/user.entity.js'
import { Role, type UserRole } from '../../authz/entities/role.entity.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { PaginationQuery } from '../../common/pagination.js'

export class UserOut {
  constructor({ id, name, email }: Required<UserOut>) {
    this.id = id
    this.name = name
    this.email = email
  }

  @ApiProperty()
  readonly id: string

  @ApiProperty()
  readonly name: string

  @ApiProperty()
  readonly email: string

  static fromUser(user: User) {
    return new UserOut({
      id: user.id,
      name: user.name,
      email: user.email,
    })
  }
}

export class UserRoleOut {
  constructor({ role, facultyId, programId }: Required<UserRoleOut>) {
    this.role = role
    this.facultyId = facultyId
    this.programId = programId
  }

  @ApiProperty({ enum: Role, example: Role.adminFaculty })
  readonly role: Role

  @ApiProperty({ type: 'string', nullable: true })
  readonly facultyId: string | null

  @ApiProperty({ type: 'string', nullable: true })
  readonly programId: string | null

  static fromUserRole(userRole: UserRole) {
    return new UserRoleOut({
      role: userRole.role,
      facultyId: userRole.facultyId,
      programId: userRole.programId,
    })
  }
}

export class UserWithRolesOut {
  constructor({ id, name, email, roles }: Required<UserWithRolesOut>) {
    this.id = id
    this.name = name
    this.email = email
    this.roles = roles
  }

  @ApiProperty()
  readonly id: string

  @ApiProperty({ example: 'Budi Santoso' })
  readonly name: string

  @ApiProperty({ example: 'budi@university.ac.id' })
  readonly email: string

  @ApiProperty({ type: [UserRoleOut] })
  readonly roles: UserRoleOut[]

  static fromAuthzUser(user: AuthzUser) {
    return new UserWithRolesOut({
      id: user.id,
      name: user.name,
      email: user.email,
      roles: user.roles.map((it) => UserRoleOut.fromUserRole(it)),
    })
  }
}

export class UsersQuery extends PaginationQuery {
  constructor(args?: Partial<UsersQuery>) {
    super()
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({
    description: 'Filter users by name or email',
    required: false,
    example: 'Budi',
  })
  @IsString()
  @IsOptional()
  search?: string

  @ApiProperty({
    description: 'Filter users by role',
    enum: Role,
    required: false,
    example: Role.adminFaculty,
  })
  @IsEnum(Role)
  @IsOptional()
  role?: Role

  @ApiProperty({
    description: 'Filter users by faculty ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  facultyId?: string

  @ApiProperty({
    description: 'Filter users by program ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  programId?: string
}
