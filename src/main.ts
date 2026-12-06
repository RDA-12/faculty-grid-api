import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'
import { ConsoleLogger, type INestApplication } from '@nestjs/common'
import { DocumentBuilder, getSchemaPath, SwaggerModule } from '@nestjs/swagger'
import { FailedResponse, SuccessResponse } from './common/app-response.js'
import { PaginationOut } from './common/pagination.js'
import { configureApp } from './configure-app.js'
import type { Express } from 'express'

async function bootstrap(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      prefix: 'FacultyGrid',
      redact: {
        paths: [
          'password',
          'accessToken',
          'refreshToken',
          'apiKey',
          'hashedPassword',
          'hashed',
        ],
      },
    }),
  })
  configureApp(app)

  const config = new DocumentBuilder()
    .addBearerAuth()
    .addGlobalResponse({
      status: 500,
      description: 'Internal failure',
      schema: {
        allOf: [
          { $ref: getSchemaPath(FailedResponse) },
          {
            properties: {
              status: {
                example: 500,
              },
            },
          },
        ],
      },
    })
    .setTitle('Faculty Grid API')
    .setDescription('API to support faculty grid platform')
    .setVersion('1.0')
    .build()
  const documentFactory = () =>
    SwaggerModule.createDocument(app, config, {
      extraModels: [FailedResponse, SuccessResponse, PaginationOut],
    })
  SwaggerModule.setup('docs', app, documentFactory)

  return app
}

const app = await bootstrap()

if (process.env.VERCEL) {
  await app.init()
} else {
  await app.listen(process.env.PORT ?? 8000)
}

const server: Express = app.getHttpAdapter().getInstance()
export default server
