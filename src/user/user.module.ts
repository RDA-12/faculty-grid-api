import { Module } from '@nestjs/common'
import { OrganizationModule } from '../organization/organization.module.js'
import { UserRepository } from './repositories/user.repository.js'
import { CreateUserUseCase } from './use-cases/create-user.use-case.js'
import { GetUserByEmailUseCase } from './use-cases/get-user-by-email.use-case.js'
import { GetUserByIdUseCase } from './use-cases/get-user-by-id.use-case.js'
import { GetUsersUseCase } from './use-cases/get-users.use-case.js'
import { UpdateMeUseCase } from './use-cases/update-me.use-case.js'
import { UpdateUserUseCase } from './use-cases/update-user.use-case.js'
import { DeleteUserUseCase } from './use-cases/delete-user.use-case.js'
import { UserController } from './controllers/user.controller.js'

/**
 * Handle users data only
 *
 * User credential data like password is handled by AuthModule
 */
@Module({
  imports: [OrganizationModule],
  controllers: [UserController],
  providers: [
    UserRepository,
    CreateUserUseCase,
    GetUserByEmailUseCase,
    GetUserByIdUseCase,
    GetUsersUseCase,
    UpdateMeUseCase,
    UpdateUserUseCase,
    DeleteUserUseCase,
  ],
  exports: [GetUserByEmailUseCase, GetUserByIdUseCase, CreateUserUseCase],
})
export class UserModule {}
