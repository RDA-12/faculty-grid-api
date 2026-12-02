import { Injectable, Logger } from '@nestjs/common'
import { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import { Role, type UserRoles } from '../entities/role.entity.js'
import { UserRoleRepository } from '../repositories/user-role.repository.js'
import {
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { GetFacultyByIdUseCase } from '../../organization/user-cases/get-faculty-by-id.use-case.js'
import { GetProgramByIdUseCase } from '../../organization/user-cases/get-program-by-id.use-case.js'

type AssignRoleParamsArgs = {
  userId: string
  role: Role
  facultyId?: string | null
  programId?: string | null
}

/** Params for AssignRoleUseCase */
export class AssignRoleParams {
  constructor({
    userId,
    role,
    facultyId = null,
    programId = null,
  }: AssignRoleParamsArgs) {
    this.userId = userId
    this.role = role
    this.facultyId = facultyId ?? null
    this.programId = programId ?? null
  }

  readonly userId: string
  readonly role: Role
  readonly facultyId: string | null
  readonly programId: string | null
}

/**
 * Use case to assigning role to a user
 */
@Injectable()
export class AssignRoleUseCase implements PromiseUseCase<
  AssignRoleParams,
  UserRoles
> {
  constructor(
    private readonly userRoleRepository: UserRoleRepository,
    private readonly getFacultyByIdUseCase: GetFacultyByIdUseCase,
    private readonly getProgramByIdUseCase: GetProgramByIdUseCase,
  ) {
    this.logger = new Logger('AssignRoleUseCase')
  }

  private readonly logger: Logger

  async execute(params: AssignRoleParams): Promise<AppResult<UserRoles>> {
    const errors: InvalidRequestError[] = []

    if (params.role === Role.admin) {
      if (params.facultyId !== null) {
        errors.push(
          new InvalidRequestError({
            property: 'facultyId',
            value: params.facultyId,
            constraints: ['facultyId must be null for admin role'],
          }),
        )
      }
      if (params.programId !== null) {
        errors.push(
          new InvalidRequestError({
            property: 'programId',
            value: params.programId,
            constraints: ['programId must be null for admin role'],
          }),
        )
      }
    } else if (params.role === Role.adminFaculty) {
      if (!params.facultyId) {
        errors.push(
          new InvalidRequestError({
            property: 'facultyId',
            value: params.facultyId,
            constraints: ['facultyId is required for admin-faculty role'],
          }),
        )
      }
      if (params.programId !== null) {
        errors.push(
          new InvalidRequestError({
            property: 'programId',
            value: params.programId,
            constraints: ['programId must be null for admin-faculty role'],
          }),
        )
      }
    } else if (params.role === Role.adminProgram) {
      if (!params.programId) {
        errors.push(
          new InvalidRequestError({
            property: 'programId',
            value: params.programId,
            constraints: ['programId is required for admin-program role'],
          }),
        )
      }
      if (params.facultyId !== null) {
        errors.push(
          new InvalidRequestError({
            property: 'facultyId',
            value: params.facultyId,
            constraints: ['facultyId must be null for admin-program role'],
          }),
        )
      }
    }

    if (errors.length > 0) {
      return AppResult.failed(new InvalidRequestException(errors))
    }

    if (params.role === Role.adminFaculty) {
      const facultyResult = await this.getFacultyByIdUseCase.execute(
        params.facultyId!,
      )
      if (facultyResult.exception) {
        return AppResult.failed(facultyResult.exception)
      }
    } else if (params.role === Role.adminProgram) {
      const programResult = await this.getProgramByIdUseCase.execute(
        params.programId!,
      )
      if (programResult.exception) {
        return AppResult.failed(programResult.exception)
      }
    }

    this.logger.debug('delegating saving assigned role to UserRoleRepository', {
      params,
    })
    return this.userRoleRepository.save(params)
  }
}
