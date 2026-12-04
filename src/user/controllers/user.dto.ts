import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { Role, type UserRole } from '../../authz/entities/role.entity.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { PaginationQuery } from '../../common/pagination.js'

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

export class UpdateUserRoleDTO {
  @ApiProperty({ enum: Role, example: Role.adminFaculty })
  @IsEnum(Role)
  role: Role

  @ApiProperty({ type: 'string', required: false, nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  facultyId?: string | null

  @ApiProperty({ type: 'string', required: false, nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  programId?: string | null
}

export class UpdateMeDTO {
  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 'budi@university.ac.id' })
  @IsEmail()
  email: string
}

export class UpdateUserDTO {
  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 'budi@university.ac.id' })
  @IsEmail()
  email: string

  @ApiProperty({ type: [UpdateUserRoleDTO] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateUserRoleDTO)
  roles: UpdateUserRoleDTO[]
}
