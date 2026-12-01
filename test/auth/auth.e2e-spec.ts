import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { createTestingApp, getAccessToken } from '../helper.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import {
  createUserMock,
  USER_EMAIL,
  USER_PASSWORD,
} from '../common/mock/db-mock-data.js'
import { ConfigService } from '@nestjs/config'
import { TestConfig } from '../common/test-config.js'
import { SecretConfig } from '../../src/common/config.js'
import { UserToken } from '../../src/auth/entities/user-credential.entity.js'

describe('Auth', () => {
  let userToken: UserToken
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(DatabaseModule)
      .useModule(TestDatabaseModule)
      .overrideProvider(ConfigService)
      .useClass(TestConfig)
      .compile()
    await createUserMock(moduleRef)

    app = createTestingApp(moduleRef)
    await app.init()

    userToken = await getAccessToken(app)
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST login', () => {
    const payload = {
      email: USER_EMAIL,
      password: USER_PASSWORD,
    }

    it('should return 422 when request body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        title: 'Permintaan tidak valid',
        detail:
          'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
        errors: [
          {
            property: 'email',
            value: 'lol',
          },
        ],
      })
    })

    it('should return 200 with token when LoginUseCase success', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(payload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({ status: 200 })
      expect(response.body.data).toHaveProperty('accessToken')
      expect(response.body.data).toHaveProperty('refreshToken')
      expect(response.body.data).toHaveProperty('expiresIn')
    })

    it('should return 401 when provided credentials is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: 'failed',
        })

      expect(response.statusCode).toBe(401)
      expect(response.body).toStrictEqual({
        status: 401,
        title: 'Kredensial tidak valid',
        detail: 'Email atau kata sandi salah. Silakan periksa kembali.',
      })
    })
  })

  describe('/POST register-admin', () => {
    const apiKey = new TestConfig().get<SecretConfig>('secret')!.api
    const payload = {
      name: 'admin',
      email: 'admin@email.com',
      password: 'password1234',
    }

    it('should return 401 when api key header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'API key tidak ditemukan',
        detail: 'Silakan sertakan API key yang valid pada header x-api-key.',
      })
    })

    it('should return 401 when api key header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', 'invalid')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'API key tidak valid',
        detail: 'API key pada header x-api-key tidak valid.',
      })
    })

    it('should return 422 when request body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        title: 'Permintaan tidak valid',
        detail:
          'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
        errors: [
          {
            property: 'name',
          },
          {
            property: 'email',
            value: 'lol',
          },
        ],
      })
    })

    it('should return 201 with user when success', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({ status: 201 })
      expect(response.body.data).toHaveProperty('id')
      expect(response.body.data).toMatchObject({
        name: payload.name,
        email: payload.email,
      })
    })

    it('should return 409 when provided email already exists', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send({
          name: 'admin',
          email: USER_EMAIL,
          password: 'failed',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toStrictEqual({
        status: 409,
        title: 'Data sudah ada',
        detail: `Pengguna dengan email ${USER_EMAIL} sudah terdaftar.`,
      })
    })
  })

  describe('/POST refresh', () => {
    it('should return 422 when refresh token is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({})

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'refreshToken',
          },
        ],
      })
    })

    it('should return 401 when refresh token is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid' })

      console.dir(response.body)
      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'Refresh token tidak valid',
      })
    })

    it('should return 200 with new access and refresh token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: userToken.refreshToken })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
      })
      expect(response.body.accessToken).not.toBe(userToken.accessToken)
      expect(response.body.refreshToken).not.toBe(userToken.refreshToken)
    })
  })
})
