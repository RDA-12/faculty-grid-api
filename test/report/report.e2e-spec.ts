import { INestApplication } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { DataSource } from 'typeorm'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import { createUserMock } from '../common/mock/db-mock-data.js'
import { TestConfig } from '../common/test-config.js'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
  getAccessToken,
} from '../helper.js'

describe('Report', () => {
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

  describe('/GET reports/faculties', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/faculties')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalFaculties: 0,
          totalPrograms: 0,
          totalInternalLecturers: 0,
          totalStaff: 0,
        },
      })
    })

    it('should return 200 with active counts excluding guest lecturers and soft-deleted records', async () => {
      const facultyOneRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const facultyTwoRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Science' })
      const facultyOneId = facultyOneRes.body.data.id as string
      const facultyTwoId = facultyTwoRes.body.data.id as string

      const programOneRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId: facultyOneId,
        })
      const programTwoRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Mathematics',
          degreeLevel: 'master',
          facultyId: facultyTwoId,
        })
      const programOneId = programOneRes.body.data.id as string
      const programTwoId = programTwoRes.body.data.id as string

      const lecturerOneRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: programOneId,
          employmentStatus: 'contract',
          academicDegree: 'doctorate',
        })
      const lecturerTwoRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, M.T.',
          programId: programOneId,
          employmentStatus: 'contract',
          academicDegree: 'master',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Undangan',
          displayName: 'Dr. Tamu Undangan',
          academicDegree: 'doctorate',
        })

      const staffOneRes = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'University Staff',
          displayName: 'University Staff, S.Kom.',
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Faculty Staff',
          displayName: 'Faculty Staff, S.T.',
          facultyId: facultyOneId,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      await request(app.getHttpServer())
        .delete(`/programs/${programTwoId}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/lecturers/${lecturerOneRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/staff/${staffOneRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(lecturerTwoRes.statusCode).toBe(201)

      const response = await request(app.getHttpServer())
        .get('/reports/faculties')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalFaculties: 2,
          totalPrograms: 1,
          totalInternalLecturers: 1,
          totalStaff: 1,
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/faculties',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/faculties')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
