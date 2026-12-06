import { HttpAdapterHost } from '@nestjs/core'
import { type INestApplication, ValidationPipe } from '@nestjs/common'
import { ResponseTransformerIntereceptor } from './common/interceptors/response-transformer.interceptor.js'
import { InvalidRequestException } from './common/app-exception.js'
import { InvalidRequestExceptionFilter } from './common/exception-filter/invalid-request.exception-filter.js'
import { UnauthorizedExceptionFilter } from './common/exception-filter/unauthorized.exception-filter.js'
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js'
import { CatchEverythingExceptionFilter } from './common/exception-filter/catch-everything.exception-filter.js'

export function configureApp(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      errorHttpStatusCode: 422,
      exceptionFactory: (errors) =>
        InvalidRequestException.fromValidationPipe(errors),
    }),
  )
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new ResponseTransformerIntereceptor(),
  )
  app.useGlobalFilters(
    new CatchEverythingExceptionFilter(app.get(HttpAdapterHost)),
    new InvalidRequestExceptionFilter(app.get(HttpAdapterHost)),
    new UnauthorizedExceptionFilter(app.get(HttpAdapterHost)),
  )
}
