import { Module } from '@nestjs/common'
import { UserModule } from '../user/user.module.js'
import { AuthenticationModule } from '@nestjs/authentication'
import { LoginUseCase } from './use-cases/login.use-case.js'
import { CredentialRepository } from './repositories/credential.repository.js'
import { AppPasswordHasher } from './utils/app-password-hasher.util.js'
import { JWT } from './utils/jwt.util.js'
import { AuthController } from './controllers/auth.controller.js'
import { RegisterAdminUseCase } from './use-cases/register-admin.user-case.js'
import { ConfigService } from '@nestjs/config'
import { ApiConfig, SecretConfig } from '../common/config.js'
import { RefreshTokenRepository } from './repositories/refresh-token.repository.js'
import { AuthzModule } from '../authz/authz.module.js'
import { RefreshAccessTokenUseCase } from './use-cases/refresh-access-token.use-case.js'
import { OrganizationModule } from '../organization/organization.module.js'
import { RegisterUserUseCase } from './use-cases/register-user.use-case.js'
import { LogoutUseCase } from './use-cases/logout.use-case.js'

/**
 * Handle user authentication
 *
 * Focus primarily on ensuring user is recognized.
 *
 * Task to check whether user can do something is handled by AuthzModule
 */
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<SecretConfig>('secret')!
        const api = configService.get<ApiConfig>('api')!

        return {
          accessToken: {
            key: secret.jwt,
            issuer: api.url,
            audience: 'web',
            ttl: '15m',
          },
        }
      },
      inject: [ConfigService],
    }),
    UserModule,
    AuthzModule,
    OrganizationModule,
  ],
  controllers: [AuthController],
  providers: [
    RefreshTokenRepository,
    CredentialRepository,
    AppPasswordHasher,
    JWT,
    LoginUseCase,
    RegisterAdminUseCase,
    RegisterUserUseCase,
    RefreshAccessTokenUseCase,
    LogoutUseCase,
  ],
})
export class AuthModule {}
