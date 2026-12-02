import { Injectable, Logger } from '@nestjs/common'
import { AppResult } from '../../common/app-result.js'
import { UserRoles } from '../entities/role.entity.js'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { UserRoleDBEntity } from '../../common/database/entities/user-role.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import type { AssignRoleParams } from '../use-cases/assign-role.use-case.js'

/**
 * Repository to manage user roles data
 */
@Injectable()
export class UserRoleRepository {
  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(UserRoleDBEntity)
    this.logger = new Logger('UserRoleRepository')
  }

  private readonly logger: Logger
  private readonly repository: Repository<UserRoleDBEntity>

  /**
   * Save new role if not yet assigned
   */
  async save(params: AssignRoleParams): Promise<AppResult<UserRoles>> {
    try {
      this.logger.debug('start getting current user roles', { params })
      const rows = await this.repository.findBy({ userId: params.userId })
      const existing = rows.find((it) => it.role === params.role)
      if (existing) {
        if (
          existing.facultyId === params.facultyId &&
          existing.programId === params.programId
        ) {
          this.logger.debug('role already exists with same scope')
          return AppResult.success(
            new UserRoles({
              userId: params.userId,
              roles: rows.map((it) => it.toDomain()),
            }),
          )
        }
        this.logger.debug('role already exists with different scope')
        return AppResult.failed(
          new AlreadyExistsException('Pengguna sudah memiliki peran tersebut.'),
        )
      }
      this.logger.debug('start saving new role')
      const userRoleDb = new UserRoleDBEntity()
      userRoleDb.userId = params.userId
      userRoleDb.role = params.role
      userRoleDb.facultyId = params.facultyId
      userRoleDb.programId = params.programId
      const newRole = await this.repository.save(userRoleDb)
      this.logger.debug('role saved', { newRole })
      return AppResult.success(
        new UserRoles({
          userId: params.userId,
          roles: [...rows.map((it) => it.toDomain()), newRole.toDomain()],
        }),
      )
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError?.code
        // Postgres foreign_key_violation code
        if (code === '23503') {
          return AppResult.failed(
            new NotFoundException(
              'Pengguna, fakultas, atau program studi tidak ditemukan.',
            ),
          )
        }
        // Postgres unique_violation code
        if (code === '23505') {
          return AppResult.failed(
            new AlreadyExistsException(
              'Pengguna sudah memiliki peran tersebut.',
            ),
          )
        }
      }
      this.logger.error('failed to save user role', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getByUserId(userId: string): Promise<AppResult<UserRoles>> {
    this.logger.debug('start getting user role by user id', { userId })
    const rows = await this.repository.findBy({ userId: userId })
    const roles = rows.map((it) => it.toDomain())
    this.logger.debug('user role obtained', { roles })
    return AppResult.success(new UserRoles({ userId: userId, roles: roles }))
  }
}
