import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { DataSource } from 'typeorm'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import { TestConfig } from '../common/test-config.js'
import { createUserMock } from '../common/mock/db-mock-data.js'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
  getAccessToken,
} from '../helper.js'

describe('Building', () => {
  let dataSource: DataSource
  let accessToken: string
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
    dataSource = moduleRef.get(DataSource)

    app = createTestingApp(moduleRef)
    await app.init()

    accessToken = (await getAccessToken(app)).accessToken
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST buildings', () => {
    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "buildings" RESTART IDENTITY CASCADE`,
      )
    })

    it('should return 201 when building is created', async () => {
      const payload = {
        name: 'Engineering Building A',
      }

      const response = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: payload,
      })
    })

    it('should return 409 when creating duplicate building name', async () => {
      await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })

      const response = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 201 when reusing name of a soft-deleted building', async () => {
      const createdRes = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })

      await request(app.getHttpServer())
        .delete(`/buildings/${createdRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const recreateRes = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })

      expect(recreateRes.statusCode).toBe(201)
      expect(recreateRes.body).toMatchObject({
        status: 201,
        data: { name: 'Engineering Building A' },
      })
    })

    it('should return 422 when name is empty or missing', async () => {
      const emptyRes = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: '' })

      expect(emptyRes.statusCode).toBe(422)
      expect(emptyRes.body).toMatchObject({
        status: 422,
        errors: [{ property: 'name' }],
      })

      const missingRes = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})

      expect(missingRes.statusCode).toBe(422)
      expect(missingRes.body).toMatchObject({
        status: 422,
        errors: [{ property: 'name' }],
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/buildings')
        .send({ name: 'Engineering Building A' })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', 'Bearer invalid')
        .send({ name: 'Engineering Building A' })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET buildings', () => {
    const created: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "buildings" RESTART IDENTITY CASCADE`,
      )
      const payloads = [
        { name: 'Building A' },
        { name: 'Building B' },
        { name: 'Science Center' },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/buildings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        created.push(res.body.data)
      }
    })

    it('should return 200 ordered by createdAt DESC', async () => {
      const expectedOrdered = [created[2], created[1], created[0]]
      const response = await request(app.getHttpServer())
        .get('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: expectedOrdered,
        pagination: {
          total: 3,
          page: 1,
          pageSize: 10,
        },
      })
    })

    it('should return paginated buildings', async () => {
      const response = await request(app.getHttpServer())
        .get('/buildings?page=2&pageSize=1')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: [created[1]],
        pagination: {
          total: 3,
          page: 2,
          pageSize: 1,
        },
      })
    })

    it('should filter by search', async () => {
      const response = await request(app.getHttpServer())
        .get('/buildings?search=Science')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.data).toStrictEqual([created[2]])
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/buildings')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/buildings')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET buildings/:id', () => {
    let createdBuilding: { id: string }

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "buildings" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })
      createdBuilding = res.body.data
    })

    it('should return 200 when building is found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdBuilding,
      })
    })

    it('should return 404 when building is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/buildings/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/buildings/${createdBuilding.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/buildings/${createdBuilding.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT buildings/:id', () => {
    let createdBuilding: { id: string; name: string }
    let secondBuilding: { id: string; name: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "buildings" RESTART IDENTITY CASCADE`,
      )
      const res1 = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })
      createdBuilding = res1.body.data

      const res2 = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building B' })
      secondBuilding = res2.body.data
    })

    it('should return 200 with updated building and persist changes', async () => {
      const updatePayload = { name: 'Science Center' }

      const response = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdBuilding.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdBuilding.id,
        ...updatePayload,
      })
    })

    it('should return 200 when updating with own name', async () => {
      const response = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: createdBuilding.name })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdBuilding,
      })
    })

    it('should return 409 when updating to duplicate name', async () => {
      const response = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: secondBuilding.name })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when building is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/buildings/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Science Center' })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when name is empty or missing', async () => {
      const emptyRes = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: '' })

      expect(emptyRes.statusCode).toBe(422)
      expect(emptyRes.body).toMatchObject({
        status: 422,
        errors: [{ property: 'name' }],
      })

      const missingRes = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})

      expect(missingRes.statusCode).toBe(422)
      expect(missingRes.body).toMatchObject({
        status: 422,
        errors: [{ property: 'name' }],
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .send({ name: 'Science Center' })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/buildings/${createdBuilding.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({ name: 'Science Center' })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE buildings/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "buildings" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/buildings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering Building A' })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing building', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/buildings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing building', async () => {
      await request(app.getHttpServer())
        .delete(`/buildings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/buildings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/buildings/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/buildings/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
