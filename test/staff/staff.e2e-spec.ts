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

describe('Staff', () => {
  let dataSource: DataSource
  let accessToken: string
  let facultyAdminToken: string
  let programAdminToken: string
  let app: INestApplication
  let faculty: { id: string }
  let otherFaculty: { id: string }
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
    faculty = facultyRes.body.data

    const programRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Informatics',
        degreeLevel: 'bachelor',
        facultyId: faculty.id,
      })
    program = programRes.body.data

    const otherProgramRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Mechanical Engineering',
        degreeLevel: 'master',
        facultyId: faculty.id,
      })
    otherProgram = otherProgramRes.body.data

    const otherFacultyRes = await request(app.getHttpServer())
      .post('/faculties')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Medicine' })
    otherFaculty = otherFacultyRes.body.data

    const otherFacultyProgramRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'General Medicine',
        degreeLevel: 'bachelor',
        facultyId: otherFaculty.id,
      })
    otherFacultyProgram = otherFacultyProgramRes.body.data

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Faculty Admin',
        email: 'staff-fac-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminFaculty, facultyId: faculty.id }],
      })
    const facLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'staff-fac-admin@university.ac.id',
        password: 'password1234',
      })
    facultyAdminToken = facLogin.body.data.accessToken as string

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Program Admin',
        email: 'staff-prog-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminProgram, programId: program.id }],
      })
    const progLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'staff-prog-admin@university.ac.id',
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
      .send({ name: 'Pranata Komputer' })
    functionalTitle = functionalTitleRes.body.data
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST staff', () => {
    beforeEach(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
    })

    it('should return 201 for university-level ASN staff with matching ASN rank', async () => {
      const payload = {
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.Kom.',
        employmentStatus: 'asn',
        rankId: asnRank.id,
        functionalTitleId: functionalTitle.id,
        academicDegree: 'bachelor',
      }

      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          facultyId: null,
          programId: null,
        },
      })
    })

    it('should return 201 for faculty-level military staff with matching military rank', async () => {
      const payload = {
        name: 'Andi Wijaya',
        displayName: 'Mayor Andi Wijaya, M.T.',
        facultyId: faculty.id,
        employmentStatus: 'military',
        rankId: militaryRank.id,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          programId: null,
          functionalTitleId: null,
        },
      })
    })

    it('should return 201 for program-level contract staff without rankId', async () => {
      const payload = {
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, S.Kom.',
        programId: program.id,
        employmentStatus: 'contract',
        academicDegree: 'bachelor',
      }

      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          facultyId: null,
          rankId: null,
          functionalTitleId: null,
        },
      })
    })

    it('should return 201 for contract staff with an existing rank', async () => {
      const payload = {
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, M.Kom.',
        programId: program.id,
        employmentStatus: 'contract',
        rankId: militaryRank.id,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          facultyId: null,
          functionalTitleId: null,
        },
      })
    })

    it('should return 422 when both facultyId and programId are set', async () => {
      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Budi Santoso, S.Kom.',
          facultyId: faculty.id,
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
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

    it('should return 422 when displayName is missing or empty', async () => {
      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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

    it('should return 422 when rankId is omitted for ASN staff', async () => {
      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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

    it('should return 404 when facultyId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          facultyId: 'not-found',
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({
        status: 404,
      })
    })

    it('should return 404 when programId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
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

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).post('/staff').send({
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
        .post('/staff')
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

  describe('/GET staff', () => {
    const expected: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
      const payloads = [
        {
          name: 'Staff 0',
          displayName: 'Dr. Staff 0, S.T., M.T.',
          facultyId: faculty.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        },
        {
          name: 'Staff 1',
          displayName: 'Mayor Staff 1, M.T.',
          programId: otherProgram.id,
          employmentStatus: 'military',
          rankId: militaryRank.id,
          academicDegree: 'master',
        },
        {
          name: 'Staff 2',
          displayName: 'Staff 2, S.Kom.',
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        expected.unshift(res.body.data)
      }
    })

    it('should return 200 with staff', async () => {
      const response = await request(app.getHttpServer())
        .get('/staff')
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

    it('should return paginated staff', async () => {
      const response = await request(app.getHttpServer())
        .get('/staff?page=2&pageSize=1')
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

    it('should filter by facultyId, programId, employmentStatus, rankId, functionalTitleId, academicDegree, and search (name or displayName)', async () => {
      const resFaculty = await request(app.getHttpServer())
        .get(`/staff?facultyId=${faculty.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resFaculty.body.data).toStrictEqual([expected[2]])

      const resProgram = await request(app.getHttpServer())
        .get(`/staff?programId=${otherProgram.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resProgram.body.data).toStrictEqual([expected[1]])

      const resStatus = await request(app.getHttpServer())
        .get('/staff?employmentStatus=contract')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resStatus.body.data).toStrictEqual([expected[0]])

      const resRank = await request(app.getHttpServer())
        .get(`/staff?rankId=${militaryRank.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resRank.body.data).toStrictEqual([expected[1]])

      const resFuncTitle = await request(app.getHttpServer())
        .get(`/staff?functionalTitleId=${functionalTitle.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resFuncTitle.body.data).toStrictEqual([expected[2]])

      const resDegree = await request(app.getHttpServer())
        .get('/staff?academicDegree=bachelor')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resDegree.body.data).toStrictEqual([expected[0]])

      const resSearchName = await request(app.getHttpServer())
        .get('/staff?search=staff 0')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchName.body.data).toStrictEqual([expected[2]])

      const resSearchDisplayName = await request(app.getHttpServer())
        .get('/staff?search=mayor')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchDisplayName.body.data).toStrictEqual([expected[1]])
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/staff')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/staff')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET staff/:id', () => {
    let createdStaff: { id: string }

    beforeAll(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
      const res = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Budi Santoso, S.Kom.',
          programId: program.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          academicDegree: 'bachelor',
        })
      createdStaff = res.body.data
    })

    it('should return 200 when staff found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/staff/${createdStaff.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdStaff,
      })
    })

    it('should return 404 when staff is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/staff/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/staff/${createdStaff.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/staff/${createdStaff.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT staff/:id', () => {
    let createdStaff: { id: string }

    beforeEach(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
      const res = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          facultyId: faculty.id,
          employmentStatus: 'asn',
          rankId: asnRank.id,
          functionalTitleId: functionalTitle.id,
          academicDegree: 'doctorate',
        })
      createdStaff = res.body.data
    })

    it('should return 200 with updated staff, switch org scope, and persist cleared nullable fields', async () => {
      const updatePayload = {
        name: 'Budi Santoso Updated',
        displayName: 'Budi Santoso, M.T.',
        facultyId: null,
        programId: otherProgram.id,
        employmentStatus: 'contract',
        rankId: null,
        functionalTitleId: null,
        academicDegree: 'master',
      }

      const response = await request(app.getHttpServer())
        .put(`/staff/${createdStaff.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdStaff.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/staff/${createdStaff.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdStaff.id,
        ...updatePayload,
      })
    })

    it('should return 422 when updating with both facultyId and programId set', async () => {
      const response = await request(app.getHttpServer())
        .put(`/staff/${createdStaff.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          facultyId: faculty.id,
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'doctorate',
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

    it('should return 422 when updating to mismatched rank type', async () => {
      const response = await request(app.getHttpServer())
        .put(`/staff/${createdStaff.id}`)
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

    it('should return 404 when staff is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/staff/not-found')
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

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/staff/${createdStaff.id}`)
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
        .put(`/staff/${createdStaff.id}`)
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

  describe('/DELETE staff/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
      const res = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, S.Kom.',
          programId: program.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing staff', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/staff/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing staff', async () => {
      await request(app.getHttpServer())
        .delete(`/staff/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/staff/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/staff/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/staff/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('scoped authorization', () => {
    beforeEach(async () => {
      await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
    })

    describe('POST /staff', () => {
      it('allows admin-faculty to create faculty and in-faculty program staff, but rejects university and other faculties', async () => {
        const resFac = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resFac.statusCode).toBe(201)

        const resProg = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Prog Staff',
            displayName: 'Prog Staff',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resProg.statusCode).toBe(201)

        const resSiblingProg = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Sibling Prog Staff',
            displayName: 'Sibling Prog Staff',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resSiblingProg.statusCode).toBe(201)

        const resUni = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resUni.statusCode).toBe(403)

        const resOtherFac = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Other Fac Staff',
            displayName: 'Other Fac Staff',
            facultyId: otherFaculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resOtherFac.statusCode).toBe(403)

        const resOtherFacProg = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Other Fac Prog Staff',
            displayName: 'Other Fac Prog Staff',
            programId: otherFacultyProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resOtherFacProg.statusCode).toBe(403)
      })

      it('allows admin-program to create own program staff only, rejecting university, faculty, and other programs', async () => {
        const resOwnProg = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Own Prog Staff',
            displayName: 'Own Prog Staff',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resOwnProg.statusCode).toBe(201)

        const resUni = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resUni.statusCode).toBe(403)

        const resFac = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resFac.statusCode).toBe(403)

        const resSiblingProg = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Sibling Prog Staff',
            displayName: 'Sibling Prog Staff',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(resSiblingProg.statusCode).toBe(403)
      })
    })

    describe('PUT /staff/:id', () => {
      it('enforces scope for admin-faculty across moves, university-wide, and other faculties', async () => {
        const facRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const facId = facRes.body.data.id as string

        const uniRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const uniId = uniRes.body.data.id as string

        const otherFacRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Other Fac Staff',
            displayName: 'Other Fac Staff',
            facultyId: otherFaculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const otherFacId = otherFacRes.body.data.id as string

        const moveFacToProg = await request(app.getHttpServer())
          .put(`/staff/${facId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Moved To Prog',
            displayName: 'Moved To Prog',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(moveFacToProg.statusCode).toBe(200)

        const moveProgToSibling = await request(app.getHttpServer())
          .put(`/staff/${facId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Moved To Sibling',
            displayName: 'Moved To Sibling',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(moveProgToSibling.statusCode).toBe(200)

        const moveToUni = await request(app.getHttpServer())
          .put(`/staff/${facId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Move Uni',
            displayName: 'Move Uni',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(moveToUni.statusCode).toBe(403)

        const moveToOtherFac = await request(app.getHttpServer())
          .put(`/staff/${facId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Move Other Fac',
            displayName: 'Move Other Fac',
            facultyId: otherFaculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(moveToOtherFac.statusCode).toBe(403)

        const updateUni = await request(app.getHttpServer())
          .put(`/staff/${uniId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Hack Uni',
            displayName: 'Hack Uni',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(updateUni.statusCode).toBe(403)

        const updateOtherFac = await request(app.getHttpServer())
          .put(`/staff/${otherFacId}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
          .send({
            name: 'Hack Other Fac',
            displayName: 'Hack Other Fac',
            facultyId: otherFaculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(updateOtherFac.statusCode).toBe(403)
      })

      it('enforces scope for admin-program across own program, moves, faculty, and university-wide', async () => {
        const ownRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Own Prog Staff',
            displayName: 'Own Prog Staff',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const ownId = ownRes.body.data.id as string

        const facRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const facId = facRes.body.data.id as string

        const uniRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const uniId = uniRes.body.data.id as string

        const updateOwn = await request(app.getHttpServer())
          .put(`/staff/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Own Updated',
            displayName: 'Own Updated',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(updateOwn.statusCode).toBe(200)

        const moveToOtherProg = await request(app.getHttpServer())
          .put(`/staff/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Move Sibling',
            displayName: 'Move Sibling',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveToOtherProg.statusCode).toBe(403)

        const moveToFac = await request(app.getHttpServer())
          .put(`/staff/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Move Fac',
            displayName: 'Move Fac',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveToFac.statusCode).toBe(403)

        const moveToUni = await request(app.getHttpServer())
          .put(`/staff/${ownId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Move Uni',
            displayName: 'Move Uni',
            employmentStatus: 'contract',
            academicDegree: 'master',
          })
        expect(moveToUni.statusCode).toBe(403)

        const updateFac = await request(app.getHttpServer())
          .put(`/staff/${facId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Hack Fac',
            displayName: 'Hack Fac',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(updateFac.statusCode).toBe(403)

        const updateUni = await request(app.getHttpServer())
          .put(`/staff/${uniId}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
          .send({
            name: 'Hack Uni',
            displayName: 'Hack Uni',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        expect(updateUni.statusCode).toBe(403)
      })
    })

    describe('DELETE /staff/:id', () => {
      it('enforces scope for admin-faculty and preserves idempotent 204', async () => {
        const facRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const siblingProgRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Sibling Prog Staff',
            displayName: 'Sibling Prog Staff',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const uniRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const otherFacRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Other Fac Staff',
            displayName: 'Other Fac Staff',
            facultyId: otherFaculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })

        const delFac = await request(app.getHttpServer())
          .delete(`/staff/${facRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delFac.statusCode).toBe(204)

        const delSiblingProg = await request(app.getHttpServer())
          .delete(`/staff/${siblingProgRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delSiblingProg.statusCode).toBe(204)

        const delMissing = await request(app.getHttpServer())
          .delete(`/staff/${facRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delMissing.statusCode).toBe(204)

        const delUni = await request(app.getHttpServer())
          .delete(`/staff/${uniRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delUni.statusCode).toBe(403)

        const delOtherFac = await request(app.getHttpServer())
          .delete(`/staff/${otherFacRes.body.data.id}`)
          .set('Authorization', `Bearer ${facultyAdminToken}`)
        expect(delOtherFac.statusCode).toBe(403)
      })

      it('enforces scope for admin-program and preserves idempotent 204', async () => {
        const ownRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Own Staff',
            displayName: 'Own Staff',
            programId: program.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const facRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Fac Staff',
            displayName: 'Fac Staff',
            facultyId: faculty.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const siblingRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Sibling Staff',
            displayName: 'Sibling Staff',
            programId: otherProgram.id,
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })
        const uniRes = await request(app.getHttpServer())
          .post('/staff')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Uni Staff',
            displayName: 'Uni Staff',
            employmentStatus: 'contract',
            academicDegree: 'bachelor',
          })

        const delOwn = await request(app.getHttpServer())
          .delete(`/staff/${ownRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delOwn.statusCode).toBe(204)

        const delMissing = await request(app.getHttpServer())
          .delete(`/staff/${ownRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delMissing.statusCode).toBe(204)

        const delFac = await request(app.getHttpServer())
          .delete(`/staff/${facRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delFac.statusCode).toBe(403)

        const delSibling = await request(app.getHttpServer())
          .delete(`/staff/${siblingRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delSibling.statusCode).toBe(403)

        const delUni = await request(app.getHttpServer())
          .delete(`/staff/${uniRes.body.data.id}`)
          .set('Authorization', `Bearer ${programAdminToken}`)
        expect(delUni.statusCode).toBe(403)
      })
    })
  })
})
