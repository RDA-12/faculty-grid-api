import { Injectable, Logger } from '@nestjs/common'
import { AppResult } from '../../common/app-result.js'
import { User } from '../entities/user.entity.js'
import type { CreateUserParams } from '../use-cases/create-user.use-case.js'
import type { GetUsersParams } from '../use-cases/get-users.use-case.js'
import { DataSource, QueryFailedError, type Repository } from 'typeorm'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { UserCredentialDBEntity } from '../../common/database/entities/user-credential.entity.js'
import { RefreshTokenDBEntity } from '../../common/database/entities/refresh-token.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

/**
 * Repository to manage user data
 */
@Injectable()
export class UserRepository {
  constructor(private readonly dataSource: DataSource) {
    this.logger = new Logger('UserRepository')
    this.repository = dataSource.getRepository(UserDBEntity)
  }

  private readonly logger: Logger
  private readonly repository: Repository<UserDBEntity>

  /**
   * Save new user based on params
   */
  async save(params: CreateUserParams): Promise<AppResult<User>> {
    try {
      const dbEntity = new UserDBEntity()
      dbEntity.name = params.name
      dbEntity.email = params.email
      this.logger.debug('start saving new user', { params })
      const savedEntity = await this.repository.save(dbEntity)
      this.logger.debug('user saved', { data: savedEntity })
      return AppResult.success(savedEntity.toDomain())
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = error.driverError.code
        // Postgresql code for unique constraint violation failed
        if (code === '23505') {
          this.logger.debug('failed to save user. email already exists')
          return AppResult.failed(
            new AlreadyExistsException(
              `Pengguna dengan email ${params.email} sudah terdaftar.`,
            ),
          )
        }
      }
      this.logger.error(`failed to save user`, { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getAll(
    params?: GetUsersParams,
  ): Promise<AppResult<PaginatedResult<AuthzUser>>> {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 10
    this.logger.debug('start getting all users', { params })
    const query = this.repository
      .createQueryBuilder('users')
      .leftJoinAndSelect('users.roles', 'user_roles')

    if (params?.search) {
      query.andWhere('(users.name LIKE :search OR users.email LIKE :search)', {
        search: `%${params.search}%`,
      })
    }

    if (params?.role || params?.facultyId || params?.programId) {
      const conditions = ['ur.user_id = users.id', 'ur.deleted_at IS NULL']
      const subParams: Record<string, string> = {}
      if (params.role) {
        conditions.push('ur.role = :role')
        subParams.role = params.role
      }
      if (params.facultyId) {
        conditions.push('ur.faculty_id = :facultyId')
        subParams.facultyId = params.facultyId
      }
      if (params.programId) {
        conditions.push('ur.program_id = :programId')
        subParams.programId = params.programId
      }
      query.andWhere(
        `EXISTS (SELECT 1 FROM "user_roles" "ur" WHERE ${conditions.join(' AND ')})`,
        subParams,
      )
    }

    const [rows, total] = await query
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .orderBy({
        'users.created_at': 'DESC',
      })
      .getManyAndCount()

    this.logger.debug('users obtained', { rows, total })
    return AppResult.success(
      new PaginatedResult({
        data: rows.map((it) => it.toAuthzDomain()),
        pagination: new PaginationResult({
          page,
          pageSize,
          total,
        }),
      }),
    )
  }

  async getByEmail(email: string): Promise<AppResult<User>> {
    this.logger.debug('start get user by its email', { email })
    const result = await this.repository.findOneBy({ email })
    if (!result) {
      this.logger.debug('failed to get user. email not found')
      return AppResult.failed(
        new NotFoundException(
          `Pengguna dengan email ${email} tidak ditemukan.`,
        ),
      )
    }
    this.logger.debug('user found', { data: result })
    return AppResult.success(result.toDomain())
  }

  async getById(id: string): Promise<AppResult<AuthzUser>> {
    this.logger.debug('start get user by its id', { id })
    const result = await this.repository.findOne({
      where: { id },
      relations: { roles: true },
    })
    if (!result) {
      this.logger.debug('failed to get user. id not found')
      return AppResult.failed(
        new NotFoundException('Pengguna tidak ditemukan.'),
      )
    }
    this.logger.debug('user found', { data: result })
    return AppResult.success(result.toAuthzDomain())
  }

  async deleteById(id: string): Promise<AppResult<null>> {
    try {
      this.logger.debug('start deleting user', { id })
      await this.dataSource.transaction(async (manager) => {
        const userRepo = manager.getRepository(UserDBEntity)
        const userDb = await userRepo.findOne({
          where: { id },
          relations: { roles: true },
        })
        if (!userDb) {
          this.logger.debug('user not found. skip deletion', { id })
          return
        }
        await userRepo.softRemove(userDb)
        await manager.softDelete(UserCredentialDBEntity, { userId: id })
        await manager.update(
          RefreshTokenDBEntity,
          { userId: id },
          { revoked: true },
        )
      })
      this.logger.debug('user deleted', { id })
      return AppResult.success(null)
    } catch (error) {
      this.logger.error('failed to delete user', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }
}
