import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { PaginatedResult, Pagination } from '../../common/pagination.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import type { Role } from '../../authz/entities/role.entity.js'
import { UserRepository } from '../repositories/user.repository.js'

export class GetUsersParams extends Pagination {
  constructor({
    page,
    pageSize,
    search,
    role,
    facultyId,
    programId,
  }: Partial<GetUsersParams> = {}) {
    super({ page, pageSize })
    this.search = search
    this.role = role
    this.facultyId = facultyId
    this.programId = programId
  }

  readonly search?: string
  readonly role?: Role
  readonly facultyId?: string
  readonly programId?: string
}

/**
 * Use case to get paginated users with their roles
 */
@Injectable()
export class GetUsersUseCase implements PromiseUseCase<
  GetUsersParams,
  PaginatedResult<AuthzUser>
> {
  constructor(private readonly userRepository: UserRepository) {
    this.logger = new Logger('GetUsersUseCase')
  }

  private readonly logger: Logger

  execute(
    params?: GetUsersParams,
  ): Promise<AppResult<PaginatedResult<AuthzUser>>> {
    this.logger.debug('delegating get users to UserRepository', { params })
    return this.userRepository.getAll(params)
  }
}
