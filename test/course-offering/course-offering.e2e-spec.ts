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

describe('CourseOffering', () => {
  let dataSource: DataSource
  let accessToken: string
  let app: INestApplication
  let courseOne: { id: string; name: string }
  let courseTwo: { id: string; name: string }
  let plannedTerm: { id: string }
  let archivedTerm: { id: string }

  const seedPrerequisites = async () => {
    for (const table of [
      'course_offerings',
      'terms',
      'academic_years',
      'courses',
      'programs',
      'faculties',
    ]) {
      await dataSource.query(`DELETE FROM "${table}"`)
    }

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
    const programId = programRes.body.data.id

    const courseOneRes = await request(app.getHttpServer())
      .post('/courses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        code: 'CS101',
        name: 'Algorithms',
        credits: 3,
        semester: 1,
        courseType: 'mandatory',
        deliveryType: 'theory',
        programId,
      })
    courseOne = courseOneRes.body.data

    const courseTwoRes = await request(app.getHttpServer())
      .post('/courses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        code: 'CS102',
        name: 'Databases',
        credits: 3,
        semester: 2,
        courseType: 'mandatory',
        deliveryType: 'theory',
        programId,
      })
    courseTwo = courseTwoRes.body.data

    const yearRes = await request(app.getHttpServer())
      .post('/academic-years')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: '2026/2027',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
        status: 'active',
      })
    const academicYearId = yearRes.body.data.id

    const plannedTermRes = await request(app.getHttpServer())
      .post('/terms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        academicYearId,
        name: 'Odd Semester',
        startDate: '2026-08-15',
        endDate: '2026-12-20',
        status: 'planned',
      })
    plannedTerm = plannedTermRes.body.data

    const archivedTermRes = await request(app.getHttpServer())
      .post('/terms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        academicYearId,
        name: 'Archived Semester',
        startDate: '2027-01-15',
        endDate: '2027-05-20',
        status: 'archived',
      })
    archivedTerm = archivedTermRes.body.data
  }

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

  describe('/POST course-offerings', () => {
    beforeEach(seedPrerequisites)

    it('should return 201 for multiple offerings (A1, A2) on same course and term', async () => {
      const payload1 = {
        termId: plannedTerm.id,
        courseId: courseOne.id,
        name: 'A1',
      }
      const res1 = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload1)

      expect(res1.statusCode).toBe(201)
      expect(res1.body).toMatchObject({
        status: 201,
        data: {
          termId: plannedTerm.id,
          course: {
            id: courseOne.id,
            name: courseOne.name,
          },
          name: 'A1',
        },
      })
      expect(res1.body.data).not.toHaveProperty('courseId')

      const payload2 = {
        termId: plannedTerm.id,
        courseId: courseOne.id,
        name: 'A2',
      }
      const res2 = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload2)

      expect(res2.statusCode).toBe(201)
      expect(res2.body).toMatchObject({
        status: 201,
        data: {
          termId: plannedTerm.id,
          course: {
            id: courseOne.id,
            name: courseOne.name,
          },
          name: 'A2',
        },
      })
    })

    it('should return 409 when creating duplicate (termId, courseId, name)', async () => {
      const payload = {
        termId: plannedTerm.id,
        courseId: courseOne.id,
        name: 'A1',
      }
      await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      const response = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 201 when reusing name of a soft-deleted offering', async () => {
      const payload = {
        termId: plannedTerm.id,
        courseId: courseOne.id,
        name: 'A1',
      }
      const createdRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      await request(app.getHttpServer())
        .delete(`/course-offerings/${createdRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const recreateRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(recreateRes.statusCode).toBe(201)
      expect(recreateRes.body).toMatchObject({
        status: 201,
        data: {
          termId: plannedTerm.id,
          course: {
            id: courseOne.id,
            name: courseOne.name,
          },
          name: 'A1',
        },
      })
    })

    it('should return 409 when term is archived', async () => {
      const response = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: archivedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when term or course does not exist or is soft-deleted', async () => {
      const missingTerm = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: 'not-found',
          courseId: courseOne.id,
          name: 'A1',
        })
      expect(missingTerm.statusCode).toBe(404)

      const missingCourse = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: 'not-found',
          name: 'A1',
        })
      expect(missingCourse.statusCode).toBe(404)

      await request(app.getHttpServer())
        .delete(`/courses/${courseOne.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const deletedCourse = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })
      expect(deletedCourse.statusCode).toBe(404)
    })

    it('should return 422 when fields are invalid or missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: '',
          courseId: '',
          name: '',
        })

      expect(response.statusCode).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining(['termId', 'courseId', 'name']),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/course-offerings')
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', 'Bearer invalid')
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET course-offerings', () => {
    const created: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await seedPrerequisites()
      const payloads = [
        {
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        },
        {
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A2',
        },
        {
          termId: plannedTerm.id,
          courseId: courseTwo.id,
          name: 'B1',
        },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        created.push(res.body.data)
      }
    })

    it('should return 200 ordered by createdAt DESC', async () => {
      const expectedOrdered = [created[2], created[1], created[0]]
      const response = await request(app.getHttpServer())
        .get('/course-offerings')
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

    it('should return paginated course offerings', async () => {
      const response = await request(app.getHttpServer())
        .get('/course-offerings?page=2&pageSize=1')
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

    it('should filter by termId, courseId, and search', async () => {
      const resTerm = await request(app.getHttpServer())
        .get(`/course-offerings?termId=${plannedTerm.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resTerm.body.data).toHaveLength(3)

      const resCourse = await request(app.getHttpServer())
        .get(`/course-offerings?courseId=${courseTwo.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resCourse.body.data).toStrictEqual([created[2]])

      const resSearch = await request(app.getHttpServer())
        .get('/course-offerings?search=A2')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearch.body.data).toStrictEqual([created[1]])

      const resCourseNameSearch = await request(app.getHttpServer())
        .get('/course-offerings?search=Algorithms')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resCourseNameSearch.body.data).toStrictEqual([])
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/course-offerings',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/course-offerings')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET course-offerings/:id', () => {
    let createdOffering: { id: string }

    beforeAll(async () => {
      await seedPrerequisites()
      const res = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })
      createdOffering = res.body.data
    })

    it('should return 200 when course offering is found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdOffering,
      })
    })

    it('should return 404 when course offering is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/course-offerings/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/course-offerings/${createdOffering.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT course-offerings/:id', () => {
    let createdOffering: {
      id: string
      termId: string
      course: { id: string; name: string }
      name: string
    }
    let secondOffering: {
      id: string
      termId: string
      course: { id: string; name: string }
      name: string
    }

    beforeEach(async () => {
      await seedPrerequisites()
      const res1 = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })
      createdOffering = res1.body.data

      const res2 = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A2',
        })
      secondOffering = res2.body.data
    })

    it('should return 200 with updated course offering and persist changes', async () => {
      const updatePayload = {
        termId: plannedTerm.id,
        courseId: courseTwo.id,
        name: 'B1',
      }

      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdOffering.id,
          termId: plannedTerm.id,
          course: {
            id: courseTwo.id,
            name: courseTwo.name,
          },
          name: 'B1',
        },
      })
      expect(response.body.data).not.toHaveProperty('courseId')

      const getRes = await request(app.getHttpServer())
        .get(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdOffering.id,
        termId: plannedTerm.id,
        course: {
          id: courseTwo.id,
          name: courseTwo.name,
        },
        name: 'B1',
      })
    })

    it('should return 200 when updating with own name', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: createdOffering.termId,
          courseId: courseTwo.id,
          name: createdOffering.name,
        })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdOffering.id,
          course: {
            id: courseTwo.id,
            name: courseTwo.name,
          },
          name: createdOffering.name,
        },
      })
    })

    it('should return 409 when updating to duplicate (termId, courseId, name)', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: secondOffering.termId,
          courseId: secondOffering.course.id,
          name: secondOffering.name,
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 409 when updating to an archived term', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: archivedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when offering or references are not found', async () => {
      const missingOffering = await request(app.getHttpServer())
        .put('/course-offerings/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A3',
        })
      expect(missingOffering.statusCode).toBe(404)

      const missingCourse = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: 'not-found',
          name: 'A3',
        })
      expect(missingCourse.statusCode).toBe(404)
    })

    it('should return 422 when fields are invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: '',
          courseId: '',
          name: '',
        })

      expect(response.statusCode).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining(['termId', 'courseId', 'name']),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A3',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/course-offerings/${createdOffering.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A3',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE course-offerings/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await seedPrerequisites()
      const res = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          termId: plannedTerm.id,
          courseId: courseOne.id,
          name: 'A1',
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing course offering', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/course-offerings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing course offering', async () => {
      await request(app.getHttpServer())
        .delete(`/course-offerings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/course-offerings/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/course-offerings/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/course-offerings/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('scoped authorization', () => {
    let facultyAdminToken: string
    let programAdminToken: string
    let termId: string
    let prog1CourseId: string
    let siblingCourseId: string
    let otherFacCourseId: string

    beforeAll(async () => {
      for (const table of [
        'course_offerings',
        'terms',
        'academic_years',
        'courses',
        'programs',
        'faculties',
      ]) {
        await dataSource.query(`DELETE FROM "${table}"`)
      }

      const fac1Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Scoped Engineering' })
      const fac1Id = fac1Res.body.data.id as string

      const fac2Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Scoped Economics' })
      const fac2Id = fac2Res.body.data.id as string

      const prog1Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId: fac1Id,
        })
      const prog1Id = prog1Res.body.data.id as string

      const siblingProgRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Information Systems',
          degreeLevel: 'bachelor',
          facultyId: fac1Id,
        })
      const siblingProgId = siblingProgRes.body.data.id as string

      const prog2Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Management',
          degreeLevel: 'bachelor',
          facultyId: fac2Id,
        })
      const prog2Id = prog2Res.body.data.id as string

      prog1CourseId = (
        await request(app.getHttpServer())
          .post('/courses')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            code: 'CS101',
            name: 'Algorithms',
            credits: 3,
            semester: 1,
            courseType: 'mandatory',
            deliveryType: 'theory',
            programId: prog1Id,
          })
      ).body.data.id as string

      siblingCourseId = (
        await request(app.getHttpServer())
          .post('/courses')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            code: 'IS101',
            name: 'Enterprise Systems',
            credits: 3,
            semester: 1,
            courseType: 'mandatory',
            deliveryType: 'theory',
            programId: siblingProgId,
          })
      ).body.data.id as string

      otherFacCourseId = (
        await request(app.getHttpServer())
          .post('/courses')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            code: 'EC101',
            name: 'Macroeconomics',
            credits: 3,
            semester: 1,
            courseType: 'mandatory',
            deliveryType: 'theory',
            programId: prog2Id,
          })
      ).body.data.id as string

      const yearId = (
        await request(app.getHttpServer())
          .post('/academic-years')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: '2026/2027',
            startDate: '2026-08-01',
            endDate: '2027-07-31',
            status: 'active',
          })
      ).body.data.id as string

      termId = (
        await request(app.getHttpServer())
          .post('/terms')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            academicYearId: yearId,
            name: 'Odd Semester',
            startDate: '2026-08-15',
            endDate: '2026-12-20',
            status: 'active',
          })
      ).body.data.id as string

      await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Offering Fac Admin',
          email: 'offering-fac-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: fac1Id }],
        })
      facultyAdminToken = (
        await request(app.getHttpServer()).post('/auth/login').send({
          email: 'offering-fac-admin@university.ac.id',
          password: 'password1234',
        })
      ).body.data.accessToken as string

      await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Offering Prog Admin',
          email: 'offering-prog-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: prog1Id }],
        })
      programAdminToken = (
        await request(app.getHttpServer()).post('/auth/login').send({
          email: 'offering-prog-admin@university.ac.id',
          password: 'password1234',
        })
      ).body.data.accessToken as string
    })

    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "course_offerings"`)
    })

    it('should scope POST /course-offerings for admin-faculty and admin-program', async () => {
      const facProg1Res = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: prog1CourseId, name: 'F1' })
      expect(facProg1Res.statusCode).toBe(201)

      const facSiblingRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: siblingCourseId, name: 'S1' })
      expect(facSiblingRes.statusCode).toBe(201)

      const facOtherRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: otherFacCourseId, name: 'O1' })
      expect(facOtherRes.statusCode).toBe(403)

      const progOkRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: prog1CourseId, name: 'P1' })
      expect(progOkRes.statusCode).toBe(201)

      const progSiblingRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: siblingCourseId, name: 'P2' })
      expect(progSiblingRes.statusCode).toBe(403)

      const progOtherRes = await request(app.getHttpServer())
        .post('/course-offerings')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: otherFacCourseId, name: 'P3' })
      expect(progOtherRes.statusCode).toBe(403)
    })

    it('should scope PUT /course-offerings/:id for admin-faculty and admin-program', async () => {
      const prog1OfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: prog1CourseId, name: 'A1' })
      ).body.data.id as string
      const siblingOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: siblingCourseId, name: 'B1' })
      ).body.data.id as string
      const otherFacOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: otherFacCourseId, name: 'C1' })
      ).body.data.id as string

      const progOkRes = await request(app.getHttpServer())
        .put(`/course-offerings/${prog1OfferingId}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: prog1CourseId, name: 'A1-Updated' })
      expect(progOkRes.statusCode).toBe(200)

      const progMoveRes = await request(app.getHttpServer())
        .put(`/course-offerings/${prog1OfferingId}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: siblingCourseId, name: 'A1-Moved' })
      expect(progMoveRes.statusCode).toBe(403)

      const progEditSiblingRes = await request(app.getHttpServer())
        .put(`/course-offerings/${siblingOfferingId}`)
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({ termId, courseId: siblingCourseId, name: 'B1-Hack' })
      expect(progEditSiblingRes.statusCode).toBe(403)

      const facMoveWithinRes = await request(app.getHttpServer())
        .put(`/course-offerings/${prog1OfferingId}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: siblingCourseId, name: 'Moved-In-Fac' })
      expect(facMoveWithinRes.statusCode).toBe(200)

      const facMoveOutRes = await request(app.getHttpServer())
        .put(`/course-offerings/${prog1OfferingId}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: otherFacCourseId, name: 'Moved-Out-Fac' })
      expect(facMoveOutRes.statusCode).toBe(403)

      const facEditOtherRes = await request(app.getHttpServer())
        .put(`/course-offerings/${otherFacOfferingId}`)
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({ termId, courseId: otherFacCourseId, name: 'C1-Hack' })
      expect(facEditOtherRes.statusCode).toBe(403)
    })

    it('should scope DELETE /course-offerings/:id for admin-faculty and admin-program', async () => {
      const prog1OfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: prog1CourseId, name: 'A1' })
      ).body.data.id as string
      const siblingOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: siblingCourseId, name: 'B1' })
      ).body.data.id as string
      const otherFacOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: otherFacCourseId, name: 'C1' })
      ).body.data.id as string

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offerings/${siblingOfferingId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(403)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offerings/${otherFacOfferingId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(403)

      expect(
        (
          await request(app.getHttpServer())
            .delete('/course-offerings/non-existent-id')
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete('/course-offerings/non-existent-id')
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offerings/${prog1OfferingId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offerings/${siblingOfferingId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(204)
    })
  })
})
