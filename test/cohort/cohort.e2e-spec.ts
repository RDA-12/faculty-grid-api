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

describe('Cohort', () => {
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

  describe('/POST cohorts', () => {
    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`,
      )
    })

    it('should return 201 when creating a cohort with default active status', async () => {
      const payload = {
        name: 'Angkatan 2024',
        entryYear: 2024,
      }

      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          status: 'active',
        },
      })
    })

    it('should return 201 when creating a cohort with explicit graduated status', async () => {
      const payload = {
        name: 'Angkatan 2019',
        entryYear: 2019,
        status: 'graduated',
      }

      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: payload,
      })
    })

    it('should return 409 when creating duplicate cohort name', async () => {
      const payload = {
        name: 'Angkatan 2024',
        entryYear: 2024,
      }

      await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2024',
          entryYear: 2025,
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 422 when request body has invalid fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: '',
          entryYear: 1800,
          status: 'invalid',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.status).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining(['name', 'entryYear', 'status']),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', 'Bearer invalid')
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET cohorts', () => {
    let expected: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`,
      )
      const payloads = [
        {
          name: 'Angkatan 2022',
          entryYear: 2022,
          status: 'graduated',
        },
        {
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: 'active',
        },
        {
          name: 'Angkatan 2023',
          entryYear: 2023,
          status: 'active',
        },
      ]
      const created: Array<Record<string, unknown>> = []
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/cohorts')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        created.push(res.body.data)
      }
      // Ordered by entryYear DESC
      expected = [created[1], created[2], created[0]]
    })

    it('should return 200 with cohorts ordered by entryYear DESC', async () => {
      const response = await request(app.getHttpServer())
        .get('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: expected,
        pagination: {
          total: 3,
          page: 1,
          pageSize: 10,
        },
      })
    })

    it('should return paginated cohorts', async () => {
      const response = await request(app.getHttpServer())
        .get('/cohorts?page=2&pageSize=1')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: [expected[1]],
        pagination: {
          total: 3,
          page: 2,
          pageSize: 1,
        },
      })
    })

    it('should filter by entryYear, status, and case-insensitive search', async () => {
      const resYear = await request(app.getHttpServer())
        .get('/cohorts?entryYear=2024')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resYear.body.data).toStrictEqual([expected[0]])

      const resStatus = await request(app.getHttpServer())
        .get('/cohorts?status=graduated')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resStatus.body.data).toStrictEqual([expected[2]])

      const resSearch = await request(app.getHttpServer())
        .get('/cohorts?search=angkatan 2023')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearch.body.data).toStrictEqual([expected[1]])
    })

    it('should return 422 when query params are invalid', async () => {
      const resYear = await request(app.getHttpServer())
        .get('/cohorts?entryYear=abc')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(resYear.statusCode).toBe(422)
      expect(resYear.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'entryYear',
          },
        ],
      })

      const resStatus = await request(app.getHttpServer())
        .get('/cohorts?status=invalid')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(resStatus.statusCode).toBe(422)
      expect(resStatus.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'status',
          },
        ],
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/cohorts')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/cohorts')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET cohorts/:id', () => {
    let createdCohort: { id: string }

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
        })
      createdCohort = res.body.data
    })

    it('should return 200 when cohort is found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/cohorts/${createdCohort.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdCohort,
      })
    })

    it('should return 404 when cohort is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/cohorts/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/cohorts/${createdCohort.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/cohorts/${createdCohort.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT cohorts/:id', () => {
    let createdCohort: { id: string }
    let secondCohort: { id: string; name: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`,
      )
      const res1 = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
        })
      createdCohort = res1.body.data

      const res2 = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2023',
          entryYear: 2023,
        })
      secondCohort = res2.body.data
    })

    it('should return 200 with updated cohort and persist changes', async () => {
      const updatePayload = {
        name: 'Angkatan 2020',
        entryYear: 2020,
        status: 'graduated',
      }

      const response = await request(app.getHttpServer())
        .put(`/cohorts/${createdCohort.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdCohort.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/cohorts/${createdCohort.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdCohort.id,
        ...updatePayload,
      })
    })

    it('should return 409 when updating to duplicate name', async () => {
      const response = await request(app.getHttpServer())
        .put(`/cohorts/${createdCohort.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: secondCohort.name,
          entryYear: 2024,
          status: 'active',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when cohort is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/cohorts/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2025',
          entryYear: 2025,
          status: 'active',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when update body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/cohorts/${createdCohort.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: '',
          entryYear: 1800,
          status: 'invalid',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.status).toBe(422)
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/cohorts/${createdCohort.id}`)
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: 'active',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/cohorts/${createdCohort.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: 'active',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE cohorts/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/cohorts')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Angkatan 2024',
          entryYear: 2024,
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing cohort', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/cohorts/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing cohort', async () => {
      await request(app.getHttpServer())
        .delete(`/cohorts/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/cohorts/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/cohorts/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/cohorts/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
