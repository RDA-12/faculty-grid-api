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

describe('Course', () => {
  let dataSource: DataSource
  let accessToken: string
  let facultyAdminToken: string
  let programAdminToken: string
  let app: INestApplication
  let program: { id: string }
  let otherProgram: { id: string }
  let otherFacultyProgram: { id: string }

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
        name: 'Information Systems',
        degreeLevel: 'bachelor',
        facultyId,
      })
    otherProgram = otherProgramRes.body.data

    const otherFacultyRes = await request(app.getHttpServer())
      .post('/faculties')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Economics' })
    const otherFacultyId = otherFacultyRes.body.data.id

    const otherFacultyProgramRes = await request(app.getHttpServer())
      .post('/programs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Management',
        degreeLevel: 'bachelor',
        facultyId: otherFacultyId,
      })
    otherFacultyProgram = otherFacultyProgramRes.body.data

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Faculty Admin',
        email: 'course-fac-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminFaculty, facultyId }],
      })
    const facLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'course-fac-admin@university.ac.id',
        password: 'password1234',
      })
    facultyAdminToken = facLogin.body.data.accessToken as string

    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Program Admin',
        email: 'course-prog-admin@university.ac.id',
        password: 'password1234',
        roles: [{ role: Role.adminProgram, programId: program.id }],
      })
    const progLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'course-prog-admin@university.ac.id',
        password: 'password1234',
      })
    programAdminToken = progLogin.body.data.accessToken as string
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST courses', () => {
    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "courses" RESTART IDENTITY CASCADE`,
      )
    })

    it('should return 201 when creating a course', async () => {
      const payload = {
        code: 'CS101',
        name: 'Data Structures',
        credits: 3,
        semester: 1,
        courseType: 'mandatory',
        deliveryType: 'theory',
        programId: program.id,
      }

      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: payload,
      })
    })

    it('should return 409 when creating duplicate course code in the same program', async () => {
      const payload = {
        code: 'CS101',
        name: 'Data Structures',
        credits: 3,
        semester: 1,
        courseType: 'mandatory',
        deliveryType: 'theory',
        programId: program.id,
      }

      await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          ...payload,
          name: 'Different Name',
          semester: 2,
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 201 when creating same course code in a different program', async () => {
      const payload = {
        code: 'CS101',
        name: 'Data Structures',
        credits: 3,
        semester: 1,
        courseType: 'mandatory',
        deliveryType: 'theory',
        programId: program.id,
      }

      await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          ...payload,
          programId: otherProgram.id,
        })

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          ...payload,
          programId: otherProgram.id,
        },
      })
    })

    it('should return 404 when programId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: 'not-found',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when request body has invalid fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: '',
          name: '',
          credits: 0,
          semester: 0,
          courseType: 'invalid',
          deliveryType: 'invalid',
          programId: '',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.status).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining([
          'code',
          'name',
          'credits',
          'semester',
          'courseType',
          'deliveryType',
          'programId',
        ]),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/courses')
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })

      excpectResponseMissingAuth(response)
    })

    it('should allow admin-faculty and admin-program to create in scope and return 403 out of scope', async () => {
      const facOkRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          code: 'CS201',
          name: 'Fac Course',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      expect(facOkRes.statusCode).toBe(201)

      const facDeniedRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          code: 'EC101',
          name: 'Other Fac Course',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      expect(facDeniedRes.statusCode).toBe(403)

      const progOkRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: 'CS202',
          name: 'Prog Course',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      expect(progOkRes.statusCode).toBe(201)

      const progSiblingDeniedRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: 'IS201',
          name: 'Sibling Prog Course',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      expect(progSiblingDeniedRes.statusCode).toBe(403)

      const progOtherFacDeniedRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: 'EC102',
          name: 'Other Fac Prog Course',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      expect(progOtherFacDeniedRes.statusCode).toBe(403)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', 'Bearer invalid')
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET courses', () => {
    const expected: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "courses" RESTART IDENTITY CASCADE`,
      )
      const payloads = [
        {
          code: 'CS101',
          name: 'Programming Fundamentals',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        },
        {
          code: 'CS201',
          name: 'Algorithms',
          credits: 4,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'labwork',
          programId: program.id,
        },
        {
          code: 'IS301',
          name: 'Cloud Architecture',
          credits: 3,
          semester: 5,
          courseType: 'elective',
          deliveryType: 'theory',
          programId: otherProgram.id,
        },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/courses')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        expected.unshift(res.body.data)
      }
    })

    it('should return 200 with courses', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses')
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

    it('should return paginated courses', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses?page=2&pageSize=1')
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

    it('should filter by programId, semester, courseType, deliveryType, and search (code or name)', async () => {
      const resProgram = await request(app.getHttpServer())
        .get(`/courses?programId=${otherProgram.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resProgram.body.data).toStrictEqual([expected[0]])

      const resSemester = await request(app.getHttpServer())
        .get('/courses?semester=2')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSemester.body.data).toStrictEqual([expected[1]])

      const resType = await request(app.getHttpServer())
        .get('/courses?courseType=elective')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resType.body.data).toStrictEqual([expected[0]])

      const resDeliveryType = await request(app.getHttpServer())
        .get('/courses?deliveryType=labwork')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resDeliveryType.body.data).toStrictEqual([expected[1]])

      const resSearchCode = await request(app.getHttpServer())
        .get('/courses?search=CS101')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchCode.body.data).toStrictEqual([expected[2]])

      const resSearchName = await request(app.getHttpServer())
        .get('/courses?search=Algorithms')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearchName.body.data).toStrictEqual([expected[1]])
    })

    it('should return 422 when deliveryType query is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses?deliveryType=invalid')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'deliveryType',
          },
        ],
      })
    })

    it('should return 422 when semester query is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses?semester=abc')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'semester',
          },
        ],
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/courses')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET courses/:id', () => {
    let createdCourse: { id: string }

    beforeAll(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "courses" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      createdCourse = res.body.data
    })

    it('should return 200 when course is found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdCourse,
      })
    })

    it('should return 404 when course is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/courses/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/courses/${createdCourse.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/courses/${createdCourse.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT courses/:id', () => {
    let createdCourse: { id: string }
    let secondCourse: { id: string; code: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "courses" RESTART IDENTITY CASCADE`,
      )
      const res1 = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      createdCourse = res1.body.data

      const res2 = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'IS201',
          name: 'Database Systems',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      secondCourse = res2.body.data
    })

    it('should return 200 with updated course and persist changes', async () => {
      const updatePayload = {
        code: 'IS202',
        name: 'Advanced Databases',
        credits: 4,
        semester: 4,
        courseType: 'elective',
        deliveryType: 'labwork',
        programId: otherProgram.id,
      }

      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdCourse.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdCourse.id,
        ...updatePayload,
      })
    })

    it('should return 409 when updating to duplicate code in target program', async () => {
      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: secondCourse.code,
          name: 'Conflict Course',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when course is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/courses/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS999',
          name: 'Missing Course',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 404 when target programId does not exist', async () => {
      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: 'not-found',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when update body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: '',
          name: '',
          credits: 0,
          semester: 0,
          courseType: 'invalid',
          deliveryType: 'invalid',
          programId: '',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.status).toBe(422)
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })

      excpectResponseMissingAuth(response)
    })

    it('should allow admin-faculty and admin-program to update in scope and return 403 out of scope or when moving out of scope', async () => {
      const otherFacCourseRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'EC101',
          name: 'Macroeconomics',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      const otherFacCourse = otherFacCourseRes.body.data

      const progOkRes = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures Prog Updated',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      expect(progOkRes.statusCode).toBe(200)

      const progMoveDeniedRes = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: 'CS101',
          name: 'Move to Sibling',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      expect(progMoveDeniedRes.statusCode).toBe(403)

      const progEditSiblingDeniedRes = await request(app.getHttpServer())
        .put(`/courses/${secondCourse.id}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          code: secondCourse.code,
          name: 'Hack Sibling',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      expect(progEditSiblingDeniedRes.statusCode).toBe(403)

      const facMoveInFacRes = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          code: 'CS101-MOVED',
          name: 'Moved Within Faculty',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      expect(facMoveInFacRes.statusCode).toBe(200)

      const facMoveOutDeniedRes = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          code: 'CS101-MOVED',
          name: 'Move Out of Faculty',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      expect(facMoveOutDeniedRes.statusCode).toBe(403)

      const facEditOtherDeniedRes = await request(app.getHttpServer())
        .put(`/courses/${otherFacCourse.id}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          code: 'EC101',
          name: 'Hack Other Faculty',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      expect(facEditOtherDeniedRes.statusCode).toBe(403)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/courses/${createdCourse.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE courses/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await dataSource.query(
        `TRUNCATE TABLE "courses" RESTART IDENTITY CASCADE`,
      )
      const res = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS101',
          name: 'Data Structures',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: program.id,
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing course', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/courses/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing course', async () => {
      await request(app.getHttpServer())
        .delete(`/courses/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/courses/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/courses/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should allow admin-faculty and admin-program to delete in scope, keep 204 on missing, and return 403 out of scope', async () => {
      const siblingCourseRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'IS101',
          name: 'Sibling Course',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherProgram.id,
        })
      const siblingCourseId = siblingCourseRes.body.data.id as string

      const otherFacCourseRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'EC101',
          name: 'Other Fac Course',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: otherFacultyProgram.id,
        })
      const otherFacCourseId = otherFacCourseRes.body.data.id as string

      const progDeniedRes = await request(app.getHttpServer())
        .delete(`/courses/${siblingCourseId}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
      expect(progDeniedRes.statusCode).toBe(403)

      const facDeniedRes = await request(app.getHttpServer())
        .delete(`/courses/${otherFacCourseId}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
      expect(facDeniedRes.statusCode).toBe(403)

      const progMissingRes = await request(app.getHttpServer())
        .delete('/courses/non-existent-id')
        .set('Authorization', `Bearer ${programAdminToken}`)
      expect(progMissingRes.statusCode).toBe(204)

      const facMissingRes = await request(app.getHttpServer())
        .delete('/courses/non-existent-id')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
      expect(facMissingRes.statusCode).toBe(204)

      const progDeleteOk = await request(app.getHttpServer())
        .delete(`/courses/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
      expect(progDeleteOk.statusCode).toBe(204)

      const facDeleteOk = await request(app.getHttpServer())
        .delete(`/courses/${siblingCourseId}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
      expect(facDeleteOk.statusCode).toBe(204)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/courses/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
