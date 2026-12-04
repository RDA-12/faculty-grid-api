import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  ConflictException,
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, type UserRole } from '../../authz/entities/role.entity.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'
import { UserRepository } from '../repositories/user.repository.js'

type UpdateUserParamsArgs = {
  id: string
  actorId: string
  name: string
  email: string
  roles: UserRole[]
}

/**
 * Params for UpdateUserUseCase
 */
export class UpdateUserParams {
  constructor({ id, actorId, name, email, roles }: UpdateUserParamsArgs) {
    this.id = id
    this.actorId = actorId
    this.name = name
    this.email = email
    this.roles = roles
  }

  readonly id: string
  readonly actorId: string
  readonly name: string
  readonly email: string
  readonly roles: UserRole[]
}

/**
 * Use case to update an existing user's profile and roles
 */
@Injectable()
export class UpdateUserUseCase implements PromiseUseCase<
  UpdateUserParams,
  AuthzUser
> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly getFacultyByIdUseCase: GetFacultyByIdUseCase,
    private readonly getProgramByIdUseCase: GetProgramByIdUseCase,
  ) {
    this.logger = new Logger('UpdateUserUseCase')
  }

  private readonly logger: Logger

  async execute(params: UpdateUserParams): Promise<AppResult<AuthzUser>> {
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

    if (
      params.id === params.actorId &&
      !params.roles.some((it) => it.role === Role.admin)
    ) {
      this.logger.debug('actor cannot remove own admin role', { params })
      return AppResult.failed(
        new ConflictException(
          'Tidak dapat menghapus peran admin dari akun sendiri.',
        ),
      )
    }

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
      }
    }

    this.logger.debug('delegating update user to UserRepository', { params })
    return this.userRepository.update(params)
  }
}
