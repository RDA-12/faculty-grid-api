import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  ForbiddenException,
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, type UserRole } from '../../authz/entities/role.entity.js'
import type { Program } from '../../organization/entities/program.entity.js'
import {
  AssignRoleParams,
  AssignRoleUseCase,
} from '../../authz/use-cases/assign-role.use-case.js'
import {
  CreateUserParams,
  CreateUserUseCase,
} from '../../user/use-cases/create-user.use-case.js'
import { CredentialRepository } from '../repositories/credential.repository.js'
import { AppPasswordHasher } from '../utils/app-password-hasher.util.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'

type RegisterUserParamsArgs = {
  actor: AuthzUser
  name: string
  email: string
  password: string
  roles: UserRole[]
}

/**
 * Params for RegisterUserUseCase
 */
export class RegisterUserParams {
  constructor({ actor, name, email, password, roles }: RegisterUserParamsArgs) {
    this.actor = actor
    this.name = name
    this.email = email
    this.password = password
    this.roles = roles
  }

  readonly actor: AuthzUser
  readonly name: string
  readonly email: string
  readonly password: string
  readonly roles: UserRole[]
}

/**
 * Use case for registering a new user with credentials and scoped roles
 */
@Injectable()
export class RegisterUserUseCase implements PromiseUseCase<
  RegisterUserParams,
  AuthzUser
> {
  constructor(
    private readonly credentialRepository: CredentialRepository,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly passwordHasher: AppPasswordHasher,
    private readonly assignRoleUseCase: AssignRoleUseCase,
    private readonly getFacultyByIdUseCase: GetFacultyByIdUseCase,
    private readonly getProgramByIdUseCase: GetProgramByIdUseCase,
  ) {
    this.logger = new Logger('RegisterUserUseCase')
  }

  private readonly logger: Logger

  async execute(params: RegisterUserParams): Promise<AppResult<AuthzUser>> {
    const errors: InvalidRequestError[] = []

    if (params.roles.length === 0) {
      errors.push(
        new InvalidRequestError({
          property: 'roles',
          value: params.roles,
          constraints: ['roles must contain at least one role'],
        }),
      )
    }

    const seenRoles = new Set<Role>()
    let hasDuplicateRole = false

    for (const [index, entry] of params.roles.entries()) {
      if (seenRoles.has(entry.role) && !hasDuplicateRole) {
        hasDuplicateRole = true
        errors.push(
          new InvalidRequestError({
            property: 'roles',
            value: entry.role,
            constraints: ['roles must not contain duplicate role types'],
          }),
        )
      }
      seenRoles.add(entry.role)

      if (entry.role === Role.admin) {
        if (entry.facultyId !== null) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.facultyId`,
              value: entry.facultyId,
              constraints: ['facultyId must be null for admin role'],
            }),
          )
        }
        if (entry.programId !== null) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.programId`,
              value: entry.programId,
              constraints: ['programId must be null for admin role'],
            }),
          )
        }
      } else if (entry.role === Role.adminFaculty) {
        if (!entry.facultyId) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.facultyId`,
              value: entry.facultyId,
              constraints: ['facultyId is required for admin-faculty role'],
            }),
          )
        }
        if (entry.programId !== null) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.programId`,
              value: entry.programId,
              constraints: ['programId must be null for admin-faculty role'],
            }),
          )
        }
      } else if (entry.role === Role.adminProgram) {
        if (!entry.programId) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.programId`,
              value: entry.programId,
              constraints: ['programId is required for admin-program role'],
            }),
          )
        }
        if (entry.facultyId !== null) {
          errors.push(
            new InvalidRequestError({
              property: `roles.${index}.facultyId`,
              value: entry.facultyId,
              constraints: ['facultyId must be null for admin-program role'],
            }),
          )
        }
      }
    }

    if (errors.length > 0) {
      return AppResult.failed(new InvalidRequestException(errors))
    }

    const isGlobalAdmin = params.actor.isA(Role.admin)
    if (!isGlobalAdmin) {
      for (const entry of params.roles) {
        if (entry.role === Role.admin) {
          return AppResult.failed(new ForbiddenException())
        }
        if (
          entry.role === Role.adminFaculty &&
          !params.actor.isAdminFaculty(entry.facultyId!)
        ) {
          return AppResult.failed(new ForbiddenException())
        }
      }
    }

    const resolvedPrograms = new Map<string, Program>()
    for (const entry of params.roles) {
      if (entry.role === Role.adminFaculty) {
        const facultyResult = await this.getFacultyByIdUseCase.execute(
          entry.facultyId!,
        )
        if (facultyResult.exception) {
          return AppResult.failed(facultyResult.exception)
        }
      } else if (entry.role === Role.adminProgram) {
        const programResult = await this.getProgramByIdUseCase.execute(
          entry.programId!,
        )
        if (programResult.exception) {
          return AppResult.failed(programResult.exception)
        }
        resolvedPrograms.set(entry.programId!, programResult.data!)
      }
    }

    if (!isGlobalAdmin) {
      for (const entry of params.roles) {
        if (entry.role === Role.adminProgram) {
          const program = resolvedPrograms.get(entry.programId!)!
          if (
            !params.actor.isAdminFaculty(program.facultyId) &&
            !params.actor.isAdminProgram(program.id)
          ) {
            return AppResult.failed(new ForbiddenException())
          }
        }
      }
    }

    this.logger.debug('delegating password hashing to AppPasswordHasher')
    const hashedResult = await this.passwordHasher.hash(params.password)
    if (hashedResult.exception) {
      this.logger.debug('password hashing failed', {
        error: hashedResult.exception,
      })
      return AppResult.failed(hashedResult.exception)
    }
    const hashed = hashedResult.data!

    this.logger.debug('delegating user creation to CreateUserUseCase', {
      name: params.name,
      email: params.email,
    })
    const userResult = await this.createUserUseCase.execute(
      new CreateUserParams({ name: params.name, email: params.email }),
    )
    if (userResult.exception) {
      this.logger.debug('user creation failed', {
        error: userResult.exception,
      })
      return AppResult.failed(userResult.exception)
    }
    const user = userResult.data!

    let assignedRoles: UserRole[] = []
    for (const entry of params.roles) {
      const assignResult = await this.assignRoleUseCase.execute(
        new AssignRoleParams({
          userId: user.id,
          role: entry.role,
          facultyId: entry.facultyId,
          programId: entry.programId,
        }),
      )
      if (assignResult.exception) {
        this.logger.debug('failed to assign role', {
          error: assignResult.exception,
        })
        return AppResult.failed(assignResult.exception)
      }
      assignedRoles = assignResult.data!.roles
    }

    this.logger.debug('delegating credential creation to CredentialRepository')
    const saveResult = await this.credentialRepository.save(user.id, hashed)
    if (saveResult.exception) {
      this.logger.debug('credential creation failed', {
        error: saveResult.exception,
      })
      return AppResult.failed(saveResult.exception)
    }

    this.logger.debug('register user success', { userId: user.id })
    return AppResult.success(
      new AuthzUser({
        id: user.id,
        name: user.name,
        email: user.email,
        roles: assignedRoles,
      }),
    )
  }
}
