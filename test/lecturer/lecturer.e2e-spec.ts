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
import { Role } from '../../src/authz/entities/role.entity.js'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
  getAccessToken,
} from '../helper.js'

describe('Lecturer', () => {
  let dataSource: DataSource
  let accessToken: string
  let facultyAdminToken: string
  let programAdminToken: string
  let app: INestApplication
  let program: { id: string }
  let otherProgram: { id: string }
  let otherFacultyProgram: { id: string }
  let asnRank: { id: string }
  let militaryRank: { id: string }
  let functionalTitle: { id: string }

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

    const facultyRes = await request(app.getHttpServer())
      .post('/faculties')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Engineering' })
    const facultyId = facultyRes.body.data.id

    const programRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Informatics',
        degreeLevel: 'bachelor',
        facultyId,
      })
    program = programRes.body.data

    const otherProgramRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Mechanical Engineering',
        degreeLevel: 'master',
        facultyId,
      })
    otherProgram = otherProgramRes.body.data

    const otherFacultyRes = await request(app.getHttpServer())
      .post('/faculties')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Medicine' })
    const otherFacultyId = otherFacultyRes.body.data.id

    const otherFacultyProgramRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'General Medicine',
        degreeLevel: 'bachelor',
        facultyId: otherFacultyId,
      })
    otherFacultyProgram = otherFacultyProgramRes.body.data

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Faculty Admin',
        email: 'lecturer-fac-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminFaculty, facultyId }],
      })
    const facLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'lecturer-fac-admin@university.ac.id',
        password: 'password1234',
      })
    facultyAdminToken = facLogin.body.data.accessToken as string

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Program Admin',
        email: 'lecturer-prog-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminProgram, programId: program.id }],
      })
    const progLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'lecturer-prog-admin@university.ac.id',
        password: 'password1234',
      })
    programAdminToken = progLogin.body.data.accessToken as string

    const asnRankRes = await request(app.getHttpServer())
      .post('/ranks')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Penata Muda (III/a)',
        shortName: 'Penda III/a',
        type: 'asn',
      })
    asnRank = asnRankRes.body.data

    const militaryRankRes = await request(app.getHttpServer())
      .post('/ranks')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Mayor', shortName: 'May', type: 'military' })
    militaryRank = militaryRankRes.body.data

    const functionalTitleRes = await request(app.getHttpServer())
      .post('/functional-titles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Lektor' })
    functionalTitle = functionalTitleRes.body.data
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST lecturers', () => {
    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
    })

    it('should return 201 for ASN lecturer with matching ASN rank', async () => {
      const payload = {
        type: 'internal',
        name: 'Budi Santoso',
        displayName: 'Dr. Budi Santoso, S.T., M.T.',
        programId: program.id,
        employmentStatus: 'asn',
        rankId: asnRank.id,
        functionalTitleId: functionalTitle.id,
        academicDegree: 'doctorate',
      }

      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: payload,
      })
    })

    it('should return 201 for military lecturer with matching military rank', async () => {
      const payload = {
        type: 'internal',
        name: 'Andi Wijaya',
        displayName: 'Mayor Inf. Andi Wijaya, M.T.',
        programId: program.id,
        employmentStatus: 'military',
        rankId: militaryRank.id,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          functionalTitleId: null,
        },
      })
    })

    it('should return 201 for contract lecturer without rankId', async () => {
      const payload = {
        type: 'internal',
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, S.Kom.',
        programId: program.id,
        employmentStatus: 'contract',
        academicDegree: 'bachelor',
      }

      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          rankId: null,
          functionalTitleId: null,
        },
      })
    })

    it('should return 201 for contract lecturer with an existing rank', async () => {
      const payload = {
        type: 'internal',
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, M.Kom.',
        programId: program.id,
        employmentStatus: 'contract',
        rankId: militaryRank.id,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          functionalTitleId: null,
        },
      })
    })

    it('should return 422 when displayName is missing or empty', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: '',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'displayName',
            value: '',
          },
        ],
      })
    })

    it('should return 422 when rankId is omitted for ASN lecturer', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'asn',
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'rankId',
          },
        ],
      })
    })

    it('should return 422 when rank type mismatches employmentStatus', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: militaryRank.id,
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'rankId',
            value: militaryRank.id,
          },
        ],
      })
    })

    it('should return 404 when programId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: 'not-found',
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({
        status: 404,
      })
    })

    it('should return 404 when rankId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: 'not-found',
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({
        status: 404,
      })
    })

    it('should return 404 when functionalTitleId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          functionalTitleId: 'not-found',
          academicDegree: 'bachelor',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({
        status: 404,
      })
    })

    it('should return 201 for guest lecturer without and with functionalTitleId', async () => {
      const resWithoutTitle = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Satu',
          displayName: 'Dr. Tamu Satu',
          academicDegree: 'doctorate',
        })

      expect(resWithoutTitle.statusCode).toBe(201)
      expect(resWithoutTitle.body).toMatchObject({
        status: 201,
        data: {
          type: 'guest',
          name: 'Tamu Satu',
          displayName: 'Dr. Tamu Satu',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: 'doctorate',
        },
      })

      const resWithTitle = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Dua',
          displayName: 'Dr. Tamu Dua',
          functionalTitleId: functionalTitle.id,
          academicDegree: 'master',
        })

      expect(resWithTitle.statusCode).toBe(201)
      expect(resWithTitle.body).toMatchObject({
        status: 201,
        data: {
          type: 'guest',
          name: 'Tamu Dua',
          displayName: 'Dr. Tamu Dua',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'master',
        },
      })
    })

    it('should return 422 when guest lecturer includes programId, employmentStatus, or rankId', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Invalid',
          displayName: 'Dr. Tamu Invalid',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(
        response.body.errors.map((e: { property: string }) => e.property),
      ).toEqual(
        expect.arrayContaining(['programId', 'employmentStatus', 'rankId']),
      )
    })

    it('should return 422 when type is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'type',
          },
        ],
      })
    })

    it('should return 422 when internal lecturer omits programId or employmentStatus', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(
        response.body.errors.map((e: { property: string }) => e.property),
      ).toEqual(expect.arrayContaining(['programId', 'employmentStatus']))
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', 'Bearer invalid')
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET lecturers', () => {
    const expected: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
      const payloads = [
        {
          type: 'internal',
          name: 'Lecturer 0',
          displayName: 'Dr. Lecturer 0, S.T., M.T.',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        },
        {
          type: 'internal',
          name: 'Lecturer 1',
          displayName: 'Mayor Lecturer 1, M.T.',
          programId: otherProgram.id,
          employmentStatus: 'military',
          rankId: militaryRank.id,
          academicDegree: 'master',
        },
        {
          type: 'internal',
          name: 'Lecturer 2',
          displayName: 'Lecturer 2, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        expected.unshift(res.body.data)
      }
    })

    it('should return 200 with lecturers', async () => {
      const response = await request(app.getHttpServer())
        .get('/lecturers')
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

    it('should return paginated lecturers', async () => {
      const response = await request(app.getHttpServer())
        .get('/lecturers?page=2&pageSize=1')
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

    it('should filter by programId, employmentStatus, rankId, functionalTitleId, academicDegree, and search (name or displayName)', async () => {
      const resProgram = await request(app.getHttpServer())
        .get(`/lecturers?programId=${otherProgram.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resProgram.body.data).toStrictEqual([expected[1]])

      const resStatus = await request(app.getHttpServer())
        .get('/lecturers?employmentStatus=contract')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resStatus.body.data).toStrictEqual([expected[0]])

      const resRank = await request(app.getHttpServer())
        .get(`/lecturers?rankId=${militaryRank.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resRank.body.data).toStrictEqual([expected[1]])

      const resFuncTitle = await request(app.getHttpServer())
        .get(`/lecturers?functionalTitleId=${functionalTitle.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resFuncTitle.body.data).toStrictEqual([expected[2]])

      const resDegree = await request(app.getHttpServer())
        .get('/lecturers?academicDegree=bachelor')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resDegree.body.data).toStrictEqual([expected[0]])

      const resSearchName = await request(app.getHttpServer())
        .get('/lecturers?search=Lecturer 0')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchName.body.data).toStrictEqual([expected[2]])

      const resSearchDisplayName = await request(app.getHttpServer())
        .get('/lecturers?search=Mayor')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchDisplayName.body.data).toStrictEqual([expected[1]])
    })

    it('should filter lecturers by type (guest vs internal)', async () => {
      const guestRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Filter',
          displayName: 'Dr. Tamu Filter',
          academicDegree: 'doctorate',
        })
      expect(guestRes.statusCode).toBe(201)

      const resGuest = await request(app.getHttpServer())
        .get('/lecturers?type=guest')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resGuest.statusCode).toBe(200)
      expect(resGuest.body.data).toStrictEqual([guestRes.body.data])

      const resInternal = await request(app.getHttpServer())
        .get('/lecturers?type=internal')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resInternal.statusCode).toBe(200)
      expect(resInternal.body.data).toStrictEqual(expected)
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/lecturers')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/lecturers')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET lecturers/:id', () => {
    let createdLecturer: { id: string }

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          academicDegree: 'doctorate',
        })
      createdLecturer = res.body.data
    })

    it('should return 200 when lecturer found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdLecturer,
      })
    })

    it('should return 404 when lecturer is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/lecturers/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/lecturers/${createdLecturer.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT lecturers/:id', () => {
    let createdLecturer: { id: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        })
      createdLecturer = res.body.data
    })

    it('should return 200 with updated lecturer and persist cleared nullable fields', async () => {
      const updatePayload = {
        name: 'Budi Santoso Updated',
        displayName: 'Budi Santoso, M.T.',
        programId: otherProgram.id,
        employmentStatus: 'contract',
        rankId: null,
        functionalTitleId: null,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .put(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdLecturer.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdLecturer.id,
        ...updatePayload,
      })
    })

    it('should return 422 when updating to mismatched rank type', async () => {
      const response = await request(app.getHttpServer())
        .put(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: program.id,
          employmentStatus: 'military',
          rankId: asnRank.id,
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'rankId',
            value: asnRank.id,
          },
        ],
      })
    })

    it('should return 404 when lecturer is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/lecturers/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 200 when updating guest lecturer and keep type as guest', async () => {
      const createGuest = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Awal',
          displayName: 'Dr. Tamu Awal',
          academicDegree: 'master',
        })
      const guestId = createGuest.body.data.id

      const response = await request(app.getHttpServer())
        .put(`/lecturers/${guestId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Tamu Updated',
          displayName: 'Dr. Tamu Updated, M.T.',
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: guestId,
          type: 'guest',
          name: 'Tamu Updated',
          displayName: 'Dr. Tamu Updated, M.T.',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        },
      })
    })

    it('should return 422 when updating guest lecturer with programId', async () => {
      const createGuest = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Tamu Awal',
          displayName: 'Dr. Tamu Awal',
          academicDegree: 'master',
        })
      const guestId = createGuest.body.data.id

      const response = await request(app.getHttpServer())
        .put(`/lecturers/${guestId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Tamu Updated',
          displayName: 'Dr. Tamu Updated',
          programId: program.id,
          academicDegree: 'master',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'programId',
            value: program.id,
          },
        ],
      })
    })

    it('should ignore type in PUT body and keep internal lecturer type unchanged', async () => {
      const response = await request(app.getHttpServer())
        .put(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Budi Santoso Updated',
          displayName: 'Budi Santoso, M.T.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'master',
        })

      expect(response.statusCode).toBe(200)
      expect(response.body.data).toMatchObject({
        id: createdLecturer.id,
        type: 'internal',
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/lecturers/${createdLecturer.id}`)
        .send({
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/lecturers/${createdLecturer.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE lecturers/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing lecturer', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/lecturers/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing lecturer', async () => {
      await request(app.getHttpServer())
        .delete(`/lecturers/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/lecturers/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/lecturers/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/lecturers/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('scoped authorization', () => {
    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
      )
    })

    describe('POST /lecturers', () => {
      it('allows admin-faculty to create internal lecturers within own faculty and guest lecturers, but rejects other faculties', async () => {
        const resOwnProg = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            type: 'internal',
            name: 'Fac Internal 1',
            displayName: 'Fac Internal 1',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(resOwnProg.statusCode).toBe(201)

        const resSiblingProg = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            type: 'internal',
            name: 'Fac Internal 2',
            displayName: 'Fac Internal 2',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(resSiblingProg.statusCode).toBe(201)

        const resGuest = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            type: 'guest',
            name: 'Fac Guest',
            displayName: 'Dr. Fac Guest',
            academicDegree: 'doctorate',
          })
        expect(resGuest.statusCode).toBe(201)

        const resOtherFac = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            type: 'internal',
            name: 'Other Fac Internal',
            displayName: 'Other Fac Internal',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(resOtherFac.statusCode).toBe(403)
      })

      it('allows admin-program to create internal lecturers in own program and guest lecturers, but rejects other programs', async () => {
        const resOwn = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            type: 'internal',
            name: 'Prog Internal',
            displayName: 'Prog Internal',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(resOwn.statusCode).toBe(201)

        const resGuest = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            type: 'guest',
            name: 'Prog Guest',
            displayName: 'Dr. Prog Guest',
            academicDegree: 'master',
          })
        expect(resGuest.statusCode).toBe(201)

        const resSiblingProg = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            type: 'internal',
            name: 'Other Prog Internal',
            displayName: 'Other Prog Internal',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(resSiblingProg.statusCode).toBe(403)
      })
    })

    describe('PUT /lecturers/:id', () => {
      it('enforces scope for admin-faculty across internal moves, guest lecturers, and external faculties', async () => {
        const inFacRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'In Faculty',
            displayName: 'In Faculty',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const inFacId = inFacRes.body.data.id as string

        const outFacRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Out Faculty',
            displayName: 'Out Faculty',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const outFacId = outFacRes.body.data.id as string

        const guestRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: 'Guest',
            displayName: 'Guest',
            academicDegree: 'master',
          })
        const guestId = guestRes.body.data.id as string

        const moveWithinFac = await request(app.getHttpServer())
          .put(`/lecturers/${inFacId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Moved Within Fac',
            displayName: 'Moved Within Fac',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveWithinFac.statusCode).toBe(200)

        const moveOutsideFac = await request(app.getHttpServer())
          .put(`/lecturers/${inFacId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Moved Out Fac',
            displayName: 'Moved Out Fac',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveOutsideFac.statusCode).toBe(403)

        const updateOutFac = await request(app.getHttpServer())
          .put(`/lecturers/${outFacId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Hack',
            displayName: 'Hack',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(updateOutFac.statusCode).toBe(403)

        const updateGuest = await request(app.getHttpServer())
          .put(`/lecturers/${guestId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Guest Updated By Fac',
            displayName: 'Guest Updated By Fac',
            academicDegree: 'doctorate',
          })
        expect(updateGuest.statusCode).toBe(200)
      })

      it('enforces scope for admin-program across own program, moves, guest lecturers, and other programs', async () => {
        const ownRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Own Prog',
            displayName: 'Own Prog',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const ownId = ownRes.body.data.id as string

        const otherProgRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Other Prog',
            displayName: 'Other Prog',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const otherProgId = otherProgRes.body.data.id as string

        const guestRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: 'Guest',
            displayName: 'Guest',
            academicDegree: 'master',
          })
        const guestId = guestRes.body.data.id as string

        const updateOwn = await request(app.getHttpServer())
          .put(`/lecturers/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Own Updated',
            displayName: 'Own Updated',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'doctorate',
          })
        expect(updateOwn.statusCode).toBe(200)

        const moveOut = await request(app.getHttpServer())
          .put(`/lecturers/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Move Out',
            displayName: 'Move Out',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveOut.statusCode).toBe(403)

        const updateOther = await request(app.getHttpServer())
          .put(`/lecturers/${otherProgId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Hack',
            displayName: 'Hack',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(updateOther.statusCode).toBe(403)

        const updateGuest = await request(app.getHttpServer())
          .put(`/lecturers/${guestId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Guest Updated By Prog',
            displayName: 'Guest Updated By Prog',
            academicDegree: 'doctorate',
          })
        expect(updateGuest.statusCode).toBe(200)
      })
    })

    describe('DELETE /lecturers/:id', () => {
      it('enforces scope for admin-faculty and preserves idempotent 204', async () => {
        const siblingRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Sibling',
            displayName: 'Sibling',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const outFacRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Out Fac',
            displayName: 'Out Fac',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const guestRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: 'Guest',
            displayName: 'Guest',
            academicDegree: 'master',
          })

        const delSibling = await request(app.getHttpServer())
          .delete(`/lecturers/${siblingRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delSibling.statusCode).toBe(204)

        const delGuest = await request(app.getHttpServer())
          .delete(`/lecturers/${guestRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delGuest.statusCode).toBe(204)

        const delMissing = await request(app.getHttpServer())
          .delete(`/lecturers/${guestRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delMissing.statusCode).toBe(204)

        const delOutFac = await request(app.getHttpServer())
          .delete(`/lecturers/${outFacRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delOutFac.statusCode).toBe(403)
      })

      it('enforces scope for admin-program and preserves idempotent 204', async () => {
        const ownRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Own',
            displayName: 'Own',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const siblingRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Sibling',
            displayName: 'Sibling',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        const guestRes = await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: 'Guest',
            displayName: 'Guest',
            academicDegree: 'master',
          })

        const delOwn = await request(app.getHttpServer())
          .delete(`/lecturers/${ownRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delOwn.statusCode).toBe(204)

        const delGuest = await request(app.getHttpServer())
          .delete(`/lecturers/${guestRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delGuest.statusCode).toBe(204)

        const delMissing = await request(app.getHttpServer())
          .delete(`/lecturers/${ownRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delMissing.statusCode).toBe(204)

        const delSibling = await request(app.getHttpServer())
          .delete(`/lecturers/${siblingRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delSibling.statusCode).toBe(403)
      })
    })
  })
})
