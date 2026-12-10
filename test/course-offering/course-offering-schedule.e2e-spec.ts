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

describe('CourseOfferingSchedule', () => {
  let dataSource: DataSource
  let accessToken: string
  let app: INestApplication
  let activeTerm: { id: string }
  let archivedTerm: { id: string }
  let offeringOne: {
    id: string
    name: string
    course: { id: string; name: string }
  }
  let offeringTwo: { id: string }
  let archivedOffering: { id: string }
  let lecturerOne: { id: string; displayName: string }
  let lecturerTwo: { id: string; displayName: string }
  let roomOne: { id: string; name: string }
  let roomTwo: { id: string; name: string }

  const seedPrerequisites = async () => {
    for (const table of [
      'course_offering_schedules',
      'course_offerings',
      'terms',
      'academic_years',
      'lecturers',
      'rooms',
      'buildings',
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

    const courseRes = await request(app.getHttpServer())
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
    const courseId = courseRes.body.data.id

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

    const activeTermRes = await request(app.getHttpServer())
      .post('/terms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        academicYearId,
        name: 'Odd Semester',
        startDate: '2026-08-15',
        endDate: '2026-12-20',
        status: 'active',
      })
    activeTerm = activeTermRes.body.data

    const plannedForOfferingRes = await request(app.getHttpServer())
      .post('/terms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        academicYearId,
        name: 'Even Semester',
        startDate: '2027-01-15',
        endDate: '2027-05-20',
        status: 'planned',
      })
    const plannedTermId = plannedForOfferingRes.body.data.id

    const offeringOneRes = await request(app.getHttpServer())
      .post('/course-offerings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        termId: activeTerm.id,
        courseId,
        name: 'A1',
      })
    offeringOne = offeringOneRes.body.data

    const offeringTwoRes = await request(app.getHttpServer())
      .post('/course-offerings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        termId: activeTerm.id,
        courseId,
        name: 'A2',
      })
    offeringTwo = offeringTwoRes.body.data

    const archivedOfferingRes = await request(app.getHttpServer())
      .post('/course-offerings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        termId: plannedTermId,
        courseId,
        name: 'B1',
      })
    archivedOffering = archivedOfferingRes.body.data

    // Archive the second term after creating an offering on it
    await request(app.getHttpServer())
      .put(`/terms/${plannedTermId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        academicYearId,
        name: 'Even Semester',
        startDate: '2027-01-15',
        endDate: '2027-05-20',
        status: 'archived',
      })
    archivedTerm = { id: plannedTermId }

    const lecturerOneRes = await request(app.getHttpServer())
      .post('/lecturers')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'internal',
        name: 'Budi Santoso',
        displayName: 'Dr. Budi Santoso',
        programId,
        employmentStatus: 'contract',
        academicDegree: 'doctorate',
      })
    lecturerOne = lecturerOneRes.body.data

    const lecturerTwoRes = await request(app.getHttpServer())
      .post('/lecturers')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'internal',
        name: 'Siti Rahma',
        displayName: 'Siti Rahma, M.T.',
        programId,
        employmentStatus: 'contract',
        academicDegree: 'master',
      })
    lecturerTwo = lecturerTwoRes.body.data

    const buildingRes = await request(app.getHttpServer())
      .post('/buildings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Main Building' })
    const buildingId = buildingRes.body.data.id

    const roomOneRes = await request(app.getHttpServer())
      .post('/rooms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        buildingId,
        name: 'R101',
        type: 'classroom',
      })
    roomOne = roomOneRes.body.data

    const roomTwoRes = await request(app.getHttpServer())
      .post('/rooms')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        buildingId,
        name: 'R102',
        type: 'lab',
      })
    roomTwo = roomTwoRes.body.data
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

  describe('/POST course-offering-schedules', () => {
    beforeEach(seedPrerequisites)

    it('should return 201 for different lecturers each week and nullable roomId (online)', async () => {
      const week1 = {
        courseOfferingId: offeringOne.id,
        weekNumber: 1,
        date: '2026-09-07',
        startTime: '08:00',
        endTime: '10:00',
        lecturerId: lecturerOne.id,
        roomId: roomOne.id,
      }
      const res1 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(week1)

      expect(res1.statusCode).toBe(201)
      expect(res1.body).toMatchObject({
        status: 201,
        data: {
          courseOffering: {
            id: offeringOne.id,
            name: offeringOne.name,
            courseId: offeringOne.course.id,
            courseName: offeringOne.course.name,
          },
          weekNumber: week1.weekNumber,
          date: week1.date,
          startTime: week1.startTime,
          endTime: week1.endTime,
          lecturer: {
            id: lecturerOne.id,
            displayName: lecturerOne.displayName,
          },
          room: {
            id: roomOne.id,
            name: roomOne.name,
          },
        },
      })

      const week2 = {
        courseOfferingId: offeringOne.id,
        weekNumber: 2,
        date: '2026-09-14',
        startTime: '08:00',
        endTime: '10:00',
        lecturerId: lecturerTwo.id,
        roomId: null,
      }
      const res2 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(week2)

      expect(res2.statusCode).toBe(201)
      expect(res2.body).toMatchObject({
        status: 201,
        data: {
          courseOffering: {
            id: offeringOne.id,
            name: offeringOne.name,
            courseId: offeringOne.course.id,
            courseName: offeringOne.course.name,
          },
          weekNumber: week2.weekNumber,
          date: week2.date,
          startTime: week2.startTime,
          endTime: week2.endTime,
          lecturer: {
            id: lecturerTwo.id,
            displayName: lecturerTwo.displayName,
          },
          room: null,
        },
      })
    })

    it('should return 409 when creating duplicate weekNumber for the same course offering', async () => {
      const payload = {
        courseOfferingId: offeringOne.id,
        weekNumber: 1,
        date: '2026-09-07',
        startTime: '08:00',
        endTime: '10:00',
        lecturerId: lecturerOne.id,
        roomId: roomOne.id,
      }
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      const dup = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          ...payload,
          date: '2026-09-08',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })

      expect(dup.statusCode).toBe(409)
    })

    it('should return 409 on room or lecturer overlap and 201 for back-to-back', async () => {
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      const roomOverlap = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerTwo.id,
          roomId: roomOne.id,
        })
      expect(roomOverlap.statusCode).toBe(409)

      const lecturerOverlap = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerOne.id,
          roomId: roomTwo.id,
        })
      expect(lecturerOverlap.statusCode).toBe(409)

      const backToBack = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(backToBack.statusCode).toBe(201)
    })

    it('should return 409 when creating a week out of date order', async () => {
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      const week1AfterWeek2 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-14',
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })

      expect(week1AfterWeek2.statusCode).toBe(409)
    })

    it('should return 422 when date is outside term range or time fields are invalid', async () => {
      const outsideTerm = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-08-01',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(outsideTerm.statusCode).toBe(422)

      const invalidTime = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 0,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '08:00',
          lecturerId: lecturerOne.id,
          roomId: '',
        })
      expect(invalidTime.statusCode).toBe(422)
    })

    it('should return 409 when course offering belongs to an archived term', async () => {
      const res = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: archivedOffering.id,
          weekNumber: 1,
          date: '2027-02-01',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      expect(res.statusCode).toBe(409)
    })

    it('should return 404 when course offering, lecturer, or room does not exist', async () => {
      const missingOffering = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: 'missing-id',
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(missingOffering.statusCode).toBe(404)

      const missingLecturer = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: 'missing-id',
          roomId: roomOne.id,
        })
      expect(missingLecturer.statusCode).toBe(404)

      const missingRoom = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: 'missing-id',
        })
      expect(missingRoom.statusCode).toBe(404)
    })

    it('should return 401 when Auth header is missing or invalid', async () => {
      const missingRes = await request(app.getHttpServer()).post(
        '/course-offering-schedules',
      )
      excpectResponseMissingAuth(missingRes)

      const invalidRes = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', 'Bearer invalid-token')
      excpectResponseInvalidAuth(invalidRes)
    })
  })

  describe('/GET course-offering-schedules', () => {
    beforeEach(seedPrerequisites)

    it('should return 200 ordered by date ASC, startTime ASC, weekNumber ASC and support filters and pagination', async () => {
      const resW2 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })
      const resW1 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      const resOther = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      const listRes = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(listRes.statusCode).toBe(200)
      expect(listRes.body.data).toStrictEqual([
        resW1.body.data,
        resOther.body.data,
        resW2.body.data,
      ])

      const paged = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ page: 1, pageSize: 2 })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(paged.body.data).toHaveLength(2)
      expect(paged.body.pagination).toMatchObject({
        page: 1,
        pageSize: 2,
        total: 3,
      })

      const byTerm = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ termId: archivedTerm.id })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byTerm.body.data).toHaveLength(0)

      const byLecturer = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ lecturerId: lecturerTwo.id, roomId: roomTwo.id })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byLecturer.body.data).toStrictEqual([resW2.body.data])

      const byDateRange = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ dateFrom: '2026-09-10', dateTo: '2026-09-14' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byDateRange.body.data).toStrictEqual([
        resOther.body.data,
        resW2.body.data,
      ])
    })

    it('should return 200 and filter schedules by search query across course, offering, lecturer, and room', async () => {
      const resW2 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })
      const resW1 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      const resOther = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      const byCourseCode = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'cs101' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byCourseCode.statusCode).toBe(200)
      expect(byCourseCode.body.data).toStrictEqual([
        resW1.body.data,
        resOther.body.data,
        resW2.body.data,
      ])

      const byCourseName = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'algo' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byCourseName.statusCode).toBe(200)
      expect(byCourseName.body.data).toStrictEqual([
        resW1.body.data,
        resOther.body.data,
        resW2.body.data,
      ])

      const byOfferingName = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'a2' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byOfferingName.statusCode).toBe(200)
      expect(byOfferingName.body.data).toStrictEqual([resOther.body.data])

      const byLecturer = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'siti' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byLecturer.statusCode).toBe(200)
      expect(byLecturer.body.data).toStrictEqual([resW2.body.data])

      const byRoom = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'r102' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(byRoom.statusCode).toBe(200)
      expect(byRoom.body.data).toStrictEqual([resW2.body.data])

      const unmatched = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .query({ search: 'nonexistent-query' })
        .set('Authorization', `Bearer ${accessToken}`)
      expect(unmatched.statusCode).toBe(200)
      expect(unmatched.body.data).toStrictEqual([])
      expect(unmatched.body.pagination).toMatchObject({
        total: 0,
      })
    })

    it('should return 401 when Auth header is missing or invalid', async () => {
      const missingRes = await request(app.getHttpServer()).get(
        '/course-offering-schedules',
      )
      excpectResponseMissingAuth(missingRes)

      const invalidRes = await request(app.getHttpServer())
        .get('/course-offering-schedules')
        .set('Authorization', 'Bearer invalid-token')
      excpectResponseInvalidAuth(invalidRes)
    })
  })

  describe('/GET course-offering-schedules/:id', () => {
    beforeEach(seedPrerequisites)

    it('should return 200 when found and 404 when not found', async () => {
      const created = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })

      const found = await request(app.getHttpServer())
        .get(`/course-offering-schedules/${created.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(found.statusCode).toBe(200)
      expect(found.body.data).toStrictEqual(created.body.data)

      const notFound = await request(app.getHttpServer())
        .get('/course-offering-schedules/non-existing-id')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(notFound.statusCode).toBe(404)
    })

    it('should return 401 when Auth header is missing or invalid', async () => {
      const missingRes = await request(app.getHttpServer()).get(
        '/course-offering-schedules/id',
      )
      excpectResponseMissingAuth(missingRes)

      const invalidRes = await request(app.getHttpServer())
        .get('/course-offering-schedules/id')
        .set('Authorization', 'Bearer invalid-token')
      excpectResponseInvalidAuth(invalidRes)
    })
  })

  describe('/PUT course-offering-schedules/:id', () => {
    beforeEach(seedPrerequisites)

    it('should allow pushing forward and delaying week 4 within week 3 and week 5 bounds, and reject out-of-order moves', async () => {
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 3,
          date: '2026-09-21',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      const w4Res = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 4,
          date: '2026-09-28',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 5,
          date: '2026-10-05',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      const w4Id = w4Res.body.data.id

      // Push week 4 forward before its original date (still > week 3) & change lecturer/room
      const pushed = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${w4Id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-09-24',
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwo.id,
          roomId: null,
        })
      expect(pushed.statusCode).toBe(200)
      expect(pushed.body.data).toMatchObject({
        id: w4Id,
        courseOffering: {
          id: offeringOne.id,
          name: offeringOne.name,
          courseId: offeringOne.course.id,
          courseName: offeringOne.course.name,
        },
        weekNumber: 4,
        date: '2026-09-24',
        startTime: '13:00',
        endTime: '15:00',
        lecturer: {
          id: lecturerTwo.id,
          displayName: lecturerTwo.displayName,
        },
        room: null,
      })

      // Delay week 4 after its original date (still < week 5)
      const delayed = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${w4Id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-10-02',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomTwo.id,
        })
      expect(delayed.statusCode).toBe(200)
      expect(delayed.body.data).toMatchObject({
        id: w4Id,
        courseOffering: {
          id: offeringOne.id,
          name: offeringOne.name,
          courseId: offeringOne.course.id,
          courseName: offeringOne.course.name,
        },
        weekNumber: 4,
        date: '2026-10-02',
        startTime: '08:00',
        endTime: '10:00',
        lecturer: {
          id: lecturerOne.id,
          displayName: lecturerOne.displayName,
        },
        room: {
          id: roomTwo.id,
          name: roomTwo.name,
        },
      })

      // Cannot push week 4 before week 3
      const pushBeforeW3 = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${w4Id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-09-20',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })
      expect(pushBeforeW3.statusCode).toBe(409)

      // Cannot delay week 4 after week 5
      const delayAfterW5 = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${w4Id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-10-06',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })
      expect(delayAfterW5.statusCode).toBe(409)
    })

    it('should return 409 on room/lecturer conflict and 422/404 for invalid data or missing schedule', async () => {
      const s1 = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringTwo.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwo.id,
          roomId: roomOne.id,
        })

      const conflict = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${s1.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(conflict.statusCode).toBe(409)

      const outOfTerm = await request(app.getHttpServer())
        .put(`/course-offering-schedules/${s1.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-08-01',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(outOfTerm.statusCode).toBe(422)

      const missing = await request(app.getHttpServer())
        .put('/course-offering-schedules/non-existing-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      expect(missing.statusCode).toBe(404)
    })

    it('should return 401 when Auth header is missing or invalid', async () => {
      const missingRes = await request(app.getHttpServer()).put(
        '/course-offering-schedules/id',
      )
      excpectResponseMissingAuth(missingRes)

      const invalidRes = await request(app.getHttpServer())
        .put('/course-offering-schedules/id')
        .set('Authorization', 'Bearer invalid-token')
      excpectResponseInvalidAuth(invalidRes)
    })
  })

  describe('/DELETE course-offering-schedules/:id', () => {
    beforeEach(seedPrerequisites)

    it('should return 204 when deleting existing or non-existing schedule and allow recreating the week', async () => {
      const created = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOne.id,
          roomId: roomOne.id,
        })
      const id = created.body.data.id

      const delExisting = await request(app.getHttpServer())
        .delete(`/course-offering-schedules/${id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(delExisting.statusCode).toBe(204)

      const delMissing = await request(app.getHttpServer())
        .delete('/course-offering-schedules/non-existing-id')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(delMissing.statusCode).toBe(204)

      const recreated = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          courseOfferingId: offeringOne.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwo.id,
          roomId: roomTwo.id,
        })
      expect(recreated.statusCode).toBe(201)
    })

    it('should return 401 when Auth header is missing or invalid', async () => {
      const missingRes = await request(app.getHttpServer()).delete(
        '/course-offering-schedules/id',
      )
      excpectResponseMissingAuth(missingRes)

      const invalidRes = await request(app.getHttpServer())
        .delete('/course-offering-schedules/id')
        .set('Authorization', 'Bearer invalid-token')
      excpectResponseInvalidAuth(invalidRes)
    })
  })

  describe('scoped authorization', () => {
    let facultyAdminToken: string
    let programAdminToken: string
    let prog1OfferingId: string
    let siblingOfferingId: string
    let otherFacOfferingId: string
    let crossProgramLecturerId: string
    let guestLecturerId: string
    let sharedRoomId: string

    beforeAll(async () => {
      for (const table of [
        'course_offering_schedules',
        'course_offerings',
        'terms',
        'academic_years',
        'lecturers',
        'rooms',
        'buildings',
        'courses',
        'programs',
        'faculties',
      ]) {
        await dataSource.query(`DELETE FROM "${table}"`)
      }

      const fac1Id = (
        await request(app.getHttpServer())
          .post('/faculties')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ name: 'Scoped Engineering' })
      ).body.data.id as string

      const fac2Id = (
        await request(app.getHttpServer())
          .post('/faculties')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ name: 'Scoped Economics' })
      ).body.data.id as string

      const prog1Id = (
        await request(app.getHttpServer())
          .post('/programs')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Informatics',
            degreeLevel: 'bachelor',
            facultyId: fac1Id,
          })
      ).body.data.id as string

      const siblingProgId = (
        await request(app.getHttpServer())
          .post('/programs')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Information Systems',
            degreeLevel: 'bachelor',
            facultyId: fac1Id,
          })
      ).body.data.id as string

      const prog2Id = (
        await request(app.getHttpServer())
          .post('/programs')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'Management',
            degreeLevel: 'bachelor',
            facultyId: fac2Id,
          })
      ).body.data.id as string

      const prog1CourseId = (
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

      const siblingCourseId = (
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

      const otherFacCourseId = (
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

      const termId = (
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

      prog1OfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: prog1CourseId, name: 'A1' })
      ).body.data.id as string

      siblingOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: siblingCourseId, name: 'B1' })
      ).body.data.id as string

      otherFacOfferingId = (
        await request(app.getHttpServer())
          .post('/course-offerings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ termId, courseId: otherFacCourseId, name: 'C1' })
      ).body.data.id as string

      crossProgramLecturerId = (
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: 'Cross Program Lecturer',
            displayName: 'Dr. Cross',
            programId: prog2Id,
            employmentStatus: 'contract',
            academicDegree: 'doctorate',
          })
      ).body.data.id as string

      guestLecturerId = (
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: 'Guest Lecturer',
            displayName: 'Dr. Guest',
            academicDegree: 'master',
          })
      ).body.data.id as string

      const buildingId = (
        await request(app.getHttpServer())
          .post('/buildings')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ name: 'Scoped Building' })
      ).body.data.id as string

      sharedRoomId = (
        await request(app.getHttpServer())
          .post('/rooms')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ buildingId, name: 'R201', type: 'classroom' })
      ).body.data.id as string

      await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Schedule Fac Admin',
          email: 'sched-fac-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: fac1Id }],
        })
      facultyAdminToken = (
        await request(app.getHttpServer()).post('/auth/login').send({
          email: 'sched-fac-admin@university.ac.id',
          password: 'password1234',
        })
      ).body.data.accessToken as string

      await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Schedule Prog Admin',
          email: 'sched-prog-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: prog1Id }],
        })
      programAdminToken = (
        await request(app.getHttpServer()).post('/auth/login').send({
          email: 'sched-prog-admin@university.ac.id',
          password: 'password1234',
        })
      ).body.data.accessToken as string
    })

    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "course_offering_schedules"`)
    })

    it('should scope POST /course-offering-schedules while allowing cross-program/guest lecturers and shared rooms', async () => {
      const progOkRes = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          courseOfferingId: prog1OfferingId,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: crossProgramLecturerId,
          roomId: sharedRoomId,
        })
      expect(progOkRes.statusCode).toBe(201)

      const progGuestRes = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          courseOfferingId: prog1OfferingId,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: guestLecturerId,
          roomId: null,
        })
      expect(progGuestRes.statusCode).toBe(201)

      const progSiblingDenied = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          courseOfferingId: siblingOfferingId,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: guestLecturerId,
          roomId: sharedRoomId,
        })
      expect(progSiblingDenied.statusCode).toBe(403)

      const progOtherFacDenied = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${programAdminToken}`)
        .send({
          courseOfferingId: otherFacOfferingId,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: guestLecturerId,
          roomId: sharedRoomId,
        })
      expect(progOtherFacDenied.statusCode).toBe(403)

      const facSiblingOk = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          courseOfferingId: siblingOfferingId,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: guestLecturerId,
          roomId: sharedRoomId,
        })
      expect(facSiblingOk.statusCode).toBe(201)

      const facOtherDenied = await request(app.getHttpServer())
        .post('/course-offering-schedules')
        .set('Authorization', `Bearer ${facultyAdminToken}`)
        .send({
          courseOfferingId: otherFacOfferingId,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '12:00',
          endTime: '14:00',
          lecturerId: guestLecturerId,
          roomId: sharedRoomId,
        })
      expect(facOtherDenied.statusCode).toBe(403)
    })

    it('should scope PUT /course-offering-schedules/:id for admin-faculty and admin-program', async () => {
      const prog1SchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: prog1OfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: crossProgramLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      const siblingSchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: siblingOfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '10:00',
            endTime: '12:00',
            lecturerId: guestLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      const otherFacSchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: otherFacOfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '12:00',
            endTime: '14:00',
            lecturerId: guestLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      expect(
        (
          await request(app.getHttpServer())
            .put(`/course-offering-schedules/${prog1SchedId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
            .send({
              date: '2026-09-08',
              startTime: '08:00',
              endTime: '10:00',
              lecturerId: guestLecturerId,
              roomId: null,
            })
        ).statusCode,
      ).toBe(200)

      expect(
        (
          await request(app.getHttpServer())
            .put(`/course-offering-schedules/${siblingSchedId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
            .send({
              date: '2026-09-08',
              startTime: '10:00',
              endTime: '12:00',
              lecturerId: guestLecturerId,
              roomId: sharedRoomId,
            })
        ).statusCode,
      ).toBe(403)

      expect(
        (
          await request(app.getHttpServer())
            .put(`/course-offering-schedules/${siblingSchedId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
            .send({
              date: '2026-09-08',
              startTime: '10:00',
              endTime: '12:00',
              lecturerId: crossProgramLecturerId,
              roomId: sharedRoomId,
            })
        ).statusCode,
      ).toBe(200)

      expect(
        (
          await request(app.getHttpServer())
            .put(`/course-offering-schedules/${otherFacSchedId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
            .send({
              date: '2026-09-08',
              startTime: '12:00',
              endTime: '14:00',
              lecturerId: guestLecturerId,
              roomId: sharedRoomId,
            })
        ).statusCode,
      ).toBe(403)
    })

    it('should scope DELETE /course-offering-schedules/:id for admin-faculty and admin-program', async () => {
      const prog1SchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: prog1OfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: crossProgramLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      const siblingSchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: siblingOfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '10:00',
            endTime: '12:00',
            lecturerId: guestLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      const otherFacSchedId = (
        await request(app.getHttpServer())
          .post('/course-offering-schedules')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            courseOfferingId: otherFacOfferingId,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '12:00',
            endTime: '14:00',
            lecturerId: guestLecturerId,
            roomId: sharedRoomId,
          })
      ).body.data.id as string

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offering-schedules/${siblingSchedId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(403)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offering-schedules/${otherFacSchedId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(403)

      expect(
        (
          await request(app.getHttpServer())
            .delete('/course-offering-schedules/non-existent-id')
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete('/course-offering-schedules/non-existent-id')
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offering-schedules/${prog1SchedId}`)
            .set('Authorization', `Bearer ${programAdminToken}`)
        ).statusCode,
      ).toBe(204)

      expect(
        (
          await request(app.getHttpServer())
            .delete(`/course-offering-schedules/${siblingSchedId}`)
            .set('Authorization', `Bearer ${facultyAdminToken}`)
        ).statusCode,
      ).toBe(204)
    })
  })
})
