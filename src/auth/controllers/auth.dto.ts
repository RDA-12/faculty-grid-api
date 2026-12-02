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
import type { UserToken } from '../entities/user-credential.entity.js'
import { User } from '../../user/entities/user.entity.js'
import { Role, type UserRole } from '../../authz/entities/role.entity.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'

export class LoginDTO {
  @ApiProperty()
  @IsEmail()
  email: string

  @ApiProperty()
  @IsString()
  password: string
}

export class UserTokenOut {
  constructor({
    accessToken,
    refreshToken,
    expiresIn,
  }: Required<UserTokenOut>) {
    this.accessToken = accessToken
    this.refreshToken = refreshToken
    this.expiresIn = expiresIn
  }

  static fromUserToken(userToken: UserToken) {
    return new UserTokenOut({
      accessToken: userToken.accessToken,
      refreshToken: userToken.refreshToken,
      expiresIn: userToken.expiresIn,
    })
  }

  @ApiProperty()
  accessToken: string

  @ApiProperty()
  refreshToken: string

  @ApiProperty()
  expiresIn: number
}

export class RegisterAdminDTO {
  @ApiProperty()
  @IsString()
  name: string

  @ApiProperty()
  @IsEmail()
  email: string

  @ApiProperty()
  @IsString()
  password: string
}

export class AuthUserOut {
  constructor({ id, name, email }: Required<AuthUserOut>) {
    this.id = id
    this.name = name
    this.email = email
  }

  static fromUser(user: User) {
    return new AuthUserOut({ id: user.id, name: user.name, email: user.email })
  }

  @ApiProperty()
  readonly id: string

  @ApiProperty()
  readonly name: string

  @ApiProperty()
  readonly email: string
}

export class RefreshTokenDTO {
  constructor(refreshToken: string) {
    this.refreshToken = refreshToken
  }

  @ApiProperty()
  @IsString()
  readonly refreshToken: string
}

export class RegisterUserRoleDTO {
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

export class RegisterUserDTO {
  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 'budi@university.ac.id' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'password1234' })
  @IsString()
  @IsNotEmpty()
  password: string

  @ApiProperty({ type: [RegisterUserRoleDTO] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RegisterUserRoleDTO)
  roles: RegisterUserRoleDTO[]
}

export class UserRoleOut {
  constructor({ role, facultyId, programId }: Required<UserRoleOut>) {
    this.role = role
    this.facultyId = facultyId
    this.programId = programId
  }

  static fromUserRole(userRole: UserRole) {
    return new UserRoleOut({
      role: userRole.role,
      facultyId: userRole.facultyId,
      programId: userRole.programId,
    })
  }

  @ApiProperty({ enum: Role, example: Role.adminFaculty })
  readonly role: Role

  @ApiProperty({ type: 'string', nullable: true })
  readonly facultyId: string | null

  @ApiProperty({ type: 'string', nullable: true })
  readonly programId: string | null
}

export class RegisteredUserOut {
  constructor({ id, name, email, roles }: Required<RegisteredUserOut>) {
    this.id = id
    this.name = name
    this.email = email
    this.roles = roles
  }

  static fromAuthzUser(user: AuthzUser) {
    return new RegisteredUserOut({
      id: user.id,
      name: user.name,
      email: user.email,
      roles: user.roles.map((it) => UserRoleOut.fromUserRole(it)),
    })
  }

  @ApiProperty()
  readonly id: string

  @ApiProperty({ example: 'Budi Santoso' })
  readonly name: string

  @ApiProperty({ example: 'budi@university.ac.id' })
  readonly email: string

  @ApiProperty({ type: [UserRoleOut] })
  readonly roles: UserRoleOut[]
}
