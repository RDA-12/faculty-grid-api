import { CurrentUser } from '@nestjs/authentication'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Put,
  Query,
} from '@nestjs/common'
import type { User } from '../entities/user.entity.js'
import type { AuthzUser } from '../../authz/entities/authz-user.js'
import { UserRole } from '../../authz/entities/role.entity.js'
import {
  ApiFailedResponse,
  ApiInvalidRequestResponse,
  ApiSuccessResponse,
} from '../../common/app-response.js'
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger'
import {
  UpdateMeDTO,
  UpdateUserDTO,
  UsersQuery,
  UserWithRolesOut,
} from './user.dto.js'
import { AppResult } from '../../common/app-result.js'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import { RequiredPermisson } from '../../authz/decorators/required-permission.decorator.js'
import { PaginatedResult } from '../../common/pagination.js'
import {
  GetUsersParams,
  GetUsersUseCase,
} from '../use-cases/get-users.use-case.js'
import { UserPolicy } from '../policies/user.policy.js'
import {
  UpdateMeParams,
  UpdateMeUseCase,
} from '../use-cases/update-me.use-case.js'
import {
  UpdateUserParams,
  UpdateUserUseCase,
} from '../use-cases/update-user.use-case.js'
import {
  DeleteUserParams,
  DeleteUserUseCase,
} from '../use-cases/delete-user.use-case.js'

@ApiBearerAuth()
@ApiTags('User')
@Controller('users')
export class UserController {
  constructor(
    private readonly getUsersUseCase: GetUsersUseCase,
    private readonly updateMeUseCase: UpdateMeUseCase,
    private readonly updateUserUseCase: UpdateUserUseCase,
    private readonly deleteUserUseCase: DeleteUserUseCase,
  ) {
    this.logger = new Logger('UserController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 200,
    description: 'Users obtained successfully',
    model: UserWithRolesOut,
    isArray: true,
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid query parameters',
  })
  @Anyone()
  @Get()
  async getUsers(
    @CurrentUser() _user: User,
    @Query() query?: UsersQuery,
  ): Promise<AppResult<PaginatedResult<UserWithRolesOut>>> {
    this.logger.debug('delegating get users to GetUsersUseCase', { query })
    const result = await this.getUsersUseCase.execute(
      new GetUsersParams(query ?? {}),
    )
    if (result.exception) {
      this.logger.debug('failed to get users', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('users obtained', { data: result.data })
    return AppResult.success(
      result.data!.mapData((it) => UserWithRolesOut.fromAuthzUser(it)),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    model: UserWithRolesOut,
    description: 'Successfully get current user',
  })
  @Anyone()
  @Get('me')
  getMe(@CurrentUser() user: AuthzUser): AppResult<UserWithRolesOut> {
    this.logger.debug(
      'delegating get current user to AuthenticationModule from nestjs',
      { user },
    )
    return AppResult.success(UserWithRolesOut.fromAuthzUser(user))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Current user updated successfully',
    model: UserWithRolesOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'User cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Email already exists',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid properties within the request body',
  })
  @Anyone()
  @Put('me')
  async updateMe(
    @CurrentUser() user: AuthzUser,
    @Body() body: UpdateMeDTO,
  ): Promise<AppResult<UserWithRolesOut>> {
    this.logger.debug('delegating update current user to UpdateMeUseCase', {
      id: user.id,
      body,
    })
    const result = await this.updateMeUseCase.execute(
      new UpdateMeParams({
        id: user.id,
        name: body.name,
        email: body.email,
      }),
    )
    if (result.exception) {
      this.logger.debug('failed to update current user', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('current user updated', { data: result.data })
    return AppResult.success(UserWithRolesOut.fromAuthzUser(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'User updated successfully',
    model: UserWithRolesOut,
  })
  @ApiFailedResponse({
    status: 404,
    description: 'User, faculty, or program cannot be found',
  })
  @ApiFailedResponse({
    status: 409,
    description: 'Email already exists or admin tries to remove own admin role',
  })
  @ApiInvalidRequestResponse({
    description: 'There are invalid properties within the request body',
  })
  @RequiredPermisson(UserPolicy, 'update')
  @Put(':id')
  async updateUser(
    @CurrentUser() user: AuthzUser,
    @Param('id') id: string,
    @Body() body: UpdateUserDTO,
  ): Promise<AppResult<UserWithRolesOut>> {
    this.logger.debug('delegating update user to UpdateUserUseCase', {
      id,
      actorId: user.id,
      body,
    })
    const result = await this.updateUserUseCase.execute(
      new UpdateUserParams({
        id,
        actorId: user.id,
        name: body.name,
        email: body.email,
        roles: body.roles.map(
          (it) =>
            new UserRole({
              role: it.role,
              facultyId: it.facultyId ?? null,
              programId: it.programId ?? null,
            }),
        ),
      }),
    )
    if (result.exception) {
      this.logger.debug('failed to update user', { error: result.exception })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('user updated', { data: result.data })
    return AppResult.success(UserWithRolesOut.fromAuthzUser(result.data!))
  }

  @ApiNoContentResponse({ description: 'User successfully deleted' })
  @ApiFailedResponse({
    status: 409,
    description: 'Cannot delete own account',
  })
  @RequiredPermisson(UserPolicy, 'delete')
  @Delete(':id')
  @HttpCode(204)
  async deleteUser(@CurrentUser() user: User, @Param('id') id: string) {
    this.logger.debug('delegating delete user to DeleteUserUseCase', {
      id,
      actorId: user.id,
    })
    const result = await this.deleteUserUseCase.execute(
      new DeleteUserParams({ id, actorId: user.id }),
    )
    if (result.exception) {
      this.logger.debug('failed to delete user', { error: result.exception })
      return result
    }
    this.logger.debug('user deleted')
  }
}
