import { CurrentUser } from '@nestjs/authentication'
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Query,
} from '@nestjs/common'
import type { User } from '../entities/user.entity.js'
import {
  ApiFailedResponse,
  ApiInvalidRequestResponse,
  ApiSuccessResponse,
} from '../../common/app-response.js'
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger'
import { UserOut, UsersQuery, UserWithRolesOut } from './user.dto.js'
import { AppResult } from '../../common/app-result.js'
import { Can } from '@nestjs/authorization'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import { RequiredPermisson } from '../../authz/decorators/required-permission.decorator.js'
import { PaginatedResult } from '../../common/pagination.js'
import {
  GetUsersParams,
  GetUsersUseCase,
} from '../use-cases/get-users.use-case.js'
import { UserPolicy } from '../policies/user.policy.js'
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
    model: UserOut,
    description: 'Successfully get current user',
  })
  @ApiFailedResponse({
    status: 401,
    description: 'Token is expired/revoked/invalid',
  })
  @Can.Anyone()
  @Get('me')
  getMe(@CurrentUser() user: User) {
    this.logger.debug(
      'delegating get current user to AuthenticationModule from nestjs',
      { user },
    )
    return AppResult.success(UserOut.fromUser(user))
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
