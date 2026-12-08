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

  describe('/GET reports/programs', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/programs')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalPrograms: 0,
          programsByDegreeLevel: {
            bachelor: 0,
            master: 0,
            doctorate: 0,
          },
          totalCourses: 0,
          totalInternalLecturers: 0,
          totalProgramStaff: 0,
        },
      })
    })

    it('should return 200 with active program report counts excluding guest lecturers, non-program staff, and soft-deleted records', async () => {
      const facultyRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const facultyId = facultyRes.body.data.id as string

      const bachelorOneRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId,
        })
      const bachelorTwoRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Civil Engineering',
          degreeLevel: 'bachelor',
          facultyId,
        })
      await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Master of Informatics',
          degreeLevel: 'master',
          facultyId,
        })
      await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Doctorate of Engineering',
          degreeLevel: 'doctorate',
          facultyId,
        })
      const bachelorOneId = bachelorOneRes.body.data.id as string
      const bachelorTwoId = bachelorTwoRes.body.data.id as string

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
          programId: bachelorOneId,
        })
      const courseTwoRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CS102',
          name: 'Data Structures',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'labwork',
          programId: bachelorOneId,
        })

      const lecturerOneRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: bachelorOneId,
          employmentStatus: 'contract',
          academicDegree: 'doctorate',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Siti Aminah',
          displayName: 'Siti Aminah, M.T.',
          programId: bachelorOneId,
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

      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'University Staff',
          displayName: 'University Staff',
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Faculty Staff',
          displayName: 'Faculty Staff',
          facultyId,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      const programStaffOneRes = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Program Staff One',
          displayName: 'Program Staff One',
          programId: bachelorOneId,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Program Staff Two',
          displayName: 'Program Staff Two',
          programId: bachelorOneId,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })

      expect(courseOneRes.statusCode).toBe(201)

      await request(app.getHttpServer())
        .delete(`/programs/${bachelorTwoId}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/courses/${courseTwoRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/lecturers/${lecturerOneRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/staff/${programStaffOneRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/programs')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalPrograms: 3,
          programsByDegreeLevel: {
            bachelor: 1,
            master: 1,
            doctorate: 1,
          },
          totalCourses: 1,
          totalInternalLecturers: 1,
          totalProgramStaff: 1,
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/programs',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/programs')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET reports/ranks', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "ranks"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts and empty top lists when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/ranks')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalRanks: 0,
          ranksByType: {
            asn: 0,
            military: 0,
          },
          topLecturerRanks: [],
          topStaffRanks: [],
        },
      })
    })

    it('should return 200 with rank counts by type and top 3 separate lecturer and staff ranks omitting 0-count and soft-deleted records', async () => {
      const facultyRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const facultyId = facultyRes.body.data.id as string

      const programRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId,
        })
      const programId = programRes.body.data.id as string

      const asn1Res = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Penata Muda (III/a)',
          shortName: 'Penda III/a',
          type: 'asn',
        })
      const asn2Res = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Penata (III/c)',
          shortName: 'Penta III/c',
          type: 'asn',
        })
      const asnUnusedRes = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Pembina (IV/a)',
          shortName: 'Pemb IV/a',
          type: 'asn',
        })
      const mil1Res = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Mayor',
          shortName: 'May',
          type: 'military',
        })
      const mil2Res = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Kolonel',
          shortName: 'Kol',
          type: 'military',
        })

      const asn1 = asn1Res.body.data as {
        id: string
        name: string
        shortName: string
        type: string
      }
      const asn2 = asn2Res.body.data as {
        id: string
        name: string
        shortName: string
        type: string
      }
      const asnUnused = asnUnusedRes.body.data as { id: string }
      const mil1 = mil1Res.body.data as {
        id: string
        name: string
        shortName: string
        type: string
      }
      const mil2 = mil2Res.body.data as {
        id: string
        name: string
        shortName: string
        type: string
      }

      // Lecturers: asn1 x2, mil1 x2 (tie -> Mayor before Penata Muda (III/a)), asn2 x1, mil2 x1 (tie -> Kolonel before Penata (III/c))
      // Plus 1 extra lecturer to be deleted
      for (const [idx, r] of [
        [asn1.id, 'asn'],
        [asn1.id, 'asn'],
        [mil1.id, 'military'],
        [mil1.id, 'military'],
        [mil2.id, 'military'],
        [asn2.id, 'asn'],
      ].entries()) {
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: `Lecturer ${idx}`,
            displayName: `Lecturer ${idx}`,
            programId,
            employmentStatus: r[1],
            rankId: r[0],
            academicDegree: 'master',
          })
      }
      const lecDeleteRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Lecturer Deleted',
          displayName: 'Lecturer Deleted',
          programId,
          employmentStatus: 'asn',
          rankId: asn2.id,
          academicDegree: 'master',
        })

      // Staff: mil2 x2, asn2 x1 (2 ranks used; 1 deleted staff on asn1)
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 1',
          displayName: 'Staff 1',
          employmentStatus: 'military',
          rankId: mil2.id,
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 2',
          displayName: 'Staff 2',
          employmentStatus: 'military',
          rankId: mil2.id,
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 3',
          displayName: 'Staff 3',
          employmentStatus: 'asn',
          rankId: asn2.id,
          academicDegree: 'bachelor',
        })
      const staffDeleteRes = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff Deleted',
          displayName: 'Staff Deleted',
          employmentStatus: 'asn',
          rankId: asn1.id,
          academicDegree: 'bachelor',
        })

      await request(app.getHttpServer())
        .delete(`/ranks/${asnUnused.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/lecturers/${lecDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/staff/${staffDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/ranks')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalRanks: 4,
          ranksByType: {
            asn: 2,
            military: 2,
          },
          topLecturerRanks: [
            {
              id: mil1.id,
              name: mil1.name,
              shortName: mil1.shortName,
              type: mil1.type,
              count: 2,
            },
            {
              id: asn1.id,
              name: asn1.name,
              shortName: asn1.shortName,
              type: asn1.type,
              count: 2,
            },
            {
              id: mil2.id,
              name: mil2.name,
              shortName: mil2.shortName,
              type: mil2.type,
              count: 1,
            },
          ],
          topStaffRanks: [
            {
              id: mil2.id,
              name: mil2.name,
              shortName: mil2.shortName,
              type: mil2.type,
              count: 2,
            },
            {
              id: asn2.id,
              name: asn2.name,
              shortName: asn2.shortName,
              type: asn2.type,
              count: 1,
            },
          ],
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/reports/ranks')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/ranks')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET reports/functional-titles', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "functional_titles"`)
      await dataSource.query(`DELETE FROM "ranks"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero count and empty top lists when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalFunctionalTitles: 0,
          topLecturerFunctionalTitles: [],
          topStaffFunctionalTitles: [],
        },
      })
    })

    it('should return 200 with top 3 internal lecturer and staff functional titles omitting guest lecturers, 0-count titles, and soft-deleted records', async () => {
      const facultyRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const facultyId = facultyRes.body.data.id as string

      const programRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId,
        })
      const programId = programRes.body.data.id as string

      const ft1Res = await request(app.getHttpServer())
        .post('/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Lektor' })
      const ft2Res = await request(app.getHttpServer())
        .post('/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Asisten Ahli' })
      const ft3Res = await request(app.getHttpServer())
        .post('/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Guru Besar' })
      const ft4Res = await request(app.getHttpServer())
        .post('/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Lektor Kepala' })
      const ftDeletedRes = await request(app.getHttpServer())
        .post('/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Deleted Functional Title' })

      const ft1 = ft1Res.body.data as { id: string; name: string }
      const ft2 = ft2Res.body.data as { id: string; name: string }
      const ft3 = ft3Res.body.data as { id: string; name: string }
      const ft4 = ft4Res.body.data as { id: string; name: string }
      const ftDeleted = ftDeletedRes.body.data as { id: string }

      // Internal lecturers: ft1 x2, ft3 x2 (tie -> Guru Besar before Lektor), ft2 x1, ft4 x1 (tie -> Asisten Ahli before Lektor Kepala)
      // Plus 1 deleted internal lecturer on ft4 and 2 guest lecturers on ft2 (excluded)
      for (const [idx, ftId] of [
        ft1.id,
        ft1.id,
        ft3.id,
        ft3.id,
        ft2.id,
        ft4.id,
      ].entries()) {
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'internal',
            name: `Lecturer ${idx}`,
            displayName: `Lecturer ${idx}`,
            programId,
            employmentStatus: 'contract',
            functionalTitleId: ftId,
            academicDegree: 'master',
          })
      }
      const lecDeleteRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Lecturer Deleted',
          displayName: 'Lecturer Deleted',
          programId,
          employmentStatus: 'contract',
          functionalTitleId: ft4.id,
          academicDegree: 'master',
        })
      for (const idx of [1, 2]) {
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            type: 'guest',
            name: `Guest ${idx}`,
            displayName: `Guest ${idx}`,
            functionalTitleId: ft2.id,
            academicDegree: 'doctorate',
          })
      }

      // Staff: ft4 x2, ft2 x1 (2 titles used; 1 deleted staff on ft1)
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 1',
          displayName: 'Staff 1',
          employmentStatus: 'contract',
          functionalTitleId: ft4.id,
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 2',
          displayName: 'Staff 2',
          employmentStatus: 'contract',
          functionalTitleId: ft4.id,
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff 3',
          displayName: 'Staff 3',
          employmentStatus: 'contract',
          functionalTitleId: ft2.id,
          academicDegree: 'bachelor',
        })
      const staffDeleteRes = await request(app.getHttpServer())
        .post('/staff')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Staff Deleted',
          displayName: 'Staff Deleted',
          employmentStatus: 'contract',
          functionalTitleId: ft1.id,
          academicDegree: 'bachelor',
        })

      await request(app.getHttpServer())
        .delete(`/functional-titles/${ftDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/lecturers/${lecDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      await request(app.getHttpServer())
        .delete(`/staff/${staffDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/functional-titles')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalFunctionalTitles: 4,
          topLecturerFunctionalTitles: [
            {
              id: ft3.id,
              name: ft3.name,
              count: 2,
            },
            {
              id: ft1.id,
              name: ft1.name,
              count: 2,
            },
            {
              id: ft2.id,
              name: ft2.name,
              count: 1,
            },
          ],
          topStaffFunctionalTitles: [
            {
              id: ft4.id,
              name: ft4.name,
              count: 2,
            },
            {
              id: ft2.id,
              name: ft2.name,
              count: 1,
            },
          ],
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/functional-titles',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/functional-titles')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET reports/lecturers/internal', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "functional_titles"`)
      await dataSource.query(`DELETE FROM "ranks"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts and empty top lists when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/internal')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          total: 0,
          byEmploymentStatus: {
            asn: 0,
            military: 0,
            contract: 0,
          },
          byAcademicDegree: {
            bachelor: 0,
            master: 0,
            doctorate: 0,
          },
          topFaculties: [],
          topPrograms: [],
        },
      })
    })

    it('should return 200 with internal lecturer report omitting guest lecturers, 0-count units, and soft-deleted records', async () => {
      const fac1Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const fac2Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Science' })
      const fac3Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Arts' })
      const fac4Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Medicine' })
      const facUnusedRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Law' })

      const fac1 = fac1Res.body.data as { id: string; name: string }
      const fac2 = fac2Res.body.data as { id: string; name: string }
      const fac3 = fac3Res.body.data as { id: string; name: string }
      const fac4 = fac4Res.body.data as { id: string; name: string }
      const facUnused = facUnusedRes.body.data as { id: string; name: string }
      expect(facUnused.id).toBeDefined()

      const prog1Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId: fac1.id,
        })
      const prog2Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Mathematics',
          degreeLevel: 'master',
          facultyId: fac2.id,
        })
      const prog3Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Design',
          degreeLevel: 'bachelor',
          facultyId: fac3.id,
        })
      const prog4Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Nursing',
          degreeLevel: 'bachelor',
          facultyId: fac4.id,
        })

      const prog1 = prog1Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog2 = prog2Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog3 = prog3Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog4 = prog4Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }

      const asnRankRes = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Penata Muda (III/a)',
          shortName: 'Penda III/a',
          type: 'asn',
        })
      const milRankRes = await request(app.getHttpServer())
        .post('/ranks')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Mayor',
          shortName: 'May',
          type: 'military',
        })
      const asnRankId = asnRankRes.body.data.id as string
      const milRankId = milRankRes.body.data.id as string

      const createPayloads = [
        {
          type: 'internal',
          name: 'L1',
          displayName: 'L1',
          programId: prog1.id,
          employmentStatus: 'asn',
          rankId: asnRankId,
          academicDegree: 'master',
        },
        {
          type: 'internal',
          name: 'L2',
          displayName: 'L2',
          programId: prog1.id,
          employmentStatus: 'asn',
          rankId: asnRankId,
          academicDegree: 'master',
        },
        {
          type: 'internal',
          name: 'L3',
          displayName: 'L3',
          programId: prog1.id,
          employmentStatus: 'military',
          rankId: milRankId,
          academicDegree: 'doctorate',
        },
        {
          type: 'internal',
          name: 'L4',
          displayName: 'L4',
          programId: prog2.id,
          employmentStatus: 'contract',
          academicDegree: 'master',
        },
        {
          type: 'internal',
          name: 'L5',
          displayName: 'L5',
          programId: prog2.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        },
        {
          type: 'internal',
          name: 'L6',
          displayName: 'L6',
          programId: prog3.id,
          employmentStatus: 'asn',
          rankId: asnRankId,
          academicDegree: 'doctorate',
        },
        {
          type: 'internal',
          name: 'L7',
          displayName: 'L7',
          programId: prog4.id,
          employmentStatus: 'contract',
          academicDegree: 'master',
        },
      ]
      for (const payload of createPayloads) {
        await request(app.getHttpServer())
          .post('/lecturers')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
      }

      const lecDeleteRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'L Delete',
          displayName: 'L Delete',
          programId: prog4.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Guest',
          displayName: 'Guest',
          academicDegree: 'doctorate',
        })

      await request(app.getHttpServer())
        .delete(`/lecturers/${lecDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/internal')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          total: 7,
          byEmploymentStatus: {
            asn: 3,
            military: 1,
            contract: 3,
          },
          byAcademicDegree: {
            bachelor: 1,
            master: 4,
            doctorate: 2,
          },
          topFaculties: [
            { id: fac1.id, name: fac1.name, count: 3 },
            { id: fac2.id, name: fac2.name, count: 2 },
            { id: fac3.id, name: fac3.name, count: 1 },
          ],
          topPrograms: [
            {
              id: prog1.id,
              name: prog1.name,
              degreeLevel: prog1.degreeLevel,
              count: 3,
            },
            {
              id: prog2.id,
              name: prog2.name,
              degreeLevel: prog2.degreeLevel,
              count: 2,
            },
            {
              id: prog3.id,
              name: prog3.name,
              degreeLevel: prog3.degreeLevel,
              count: 1,
            },
          ],
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/lecturers/internal',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/internal')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET reports/lecturers/guest', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "functional_titles"`)
      await dataSource.query(`DELETE FROM "ranks"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/guest')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          total: 0,
          byAcademicDegree: {
            bachelor: 0,
            master: 0,
            doctorate: 0,
          },
        },
      })
    })

    it('should return 200 with guest lecturer counts omitting internal and soft-deleted lecturers', async () => {
      const facRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const progRes = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId: facRes.body.data.id,
        })

      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'internal',
          name: 'Internal',
          displayName: 'Internal',
          programId: progRes.body.data.id,
          employmentStatus: 'contract',
          academicDegree: 'bachelor',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Guest Master',
          displayName: 'Guest Master',
          academicDegree: 'master',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Guest Doc 1',
          displayName: 'Guest Doc 1',
          academicDegree: 'doctorate',
        })
      await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Guest Doc 2',
          displayName: 'Guest Doc 2',
          academicDegree: 'doctorate',
        })
      const guestDeleteRes = await request(app.getHttpServer())
        .post('/lecturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'guest',
          name: 'Guest Delete',
          displayName: 'Guest Delete',
          academicDegree: 'bachelor',
        })

      await request(app.getHttpServer())
        .delete(`/lecturers/${guestDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/guest')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          total: 3,
          byAcademicDegree: {
            bachelor: 0,
            master: 1,
            doctorate: 2,
          },
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/lecturers/guest',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/lecturers/guest')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET reports/courses', () => {
    beforeEach(async () => {
      await dataSource.query(`DELETE FROM "courses"`)
      await dataSource.query(`DELETE FROM "staff"`)
      await dataSource.query(`DELETE FROM "lecturers"`)
      await dataSource.query(`DELETE FROM "functional_titles"`)
      await dataSource.query(`DELETE FROM "ranks"`)
      await dataSource.query(`DELETE FROM "programs"`)
      await dataSource.query(`DELETE FROM "faculties"`)
    })

    it('should return 200 with zero counts and empty top lists when tables are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/courses')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalCourses: 0,
          byCourseType: {
            mandatory: 0,
            elective: 0,
          },
          byDeliveryType: {
            theory: 0,
            labwork: 0,
          },
          topFaculties: [],
          topPrograms: [],
        },
      })
    })

    it('should return 200 with course report omitting 0-count units and soft-deleted courses', async () => {
      const fac1Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Engineering' })
      const fac2Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Science' })
      const fac3Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Arts' })
      const fac4Res = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Medicine' })
      const facUnusedRes = await request(app.getHttpServer())
        .post('/faculties')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Law' })

      const fac1 = fac1Res.body.data as { id: string; name: string }
      const fac2 = fac2Res.body.data as { id: string; name: string }
      const fac3 = fac3Res.body.data as { id: string; name: string }
      const fac4 = fac4Res.body.data as { id: string; name: string }
      const facUnused = facUnusedRes.body.data as { id: string; name: string }
      expect(facUnused.id).toBeDefined()

      const prog1Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Informatics',
          degreeLevel: 'bachelor',
          facultyId: fac1.id,
        })
      const prog2Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Mathematics',
          degreeLevel: 'master',
          facultyId: fac2.id,
        })
      const prog3Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Design',
          degreeLevel: 'bachelor',
          facultyId: fac3.id,
        })
      const prog4Res = await request(app.getHttpServer())
        .post('/programs')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Nursing',
          degreeLevel: 'bachelor',
          facultyId: fac4.id,
        })

      const prog1 = prog1Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog2 = prog2Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog3 = prog3Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }
      const prog4 = prog4Res.body.data as {
        id: string
        name: string
        degreeLevel: string
      }

      const coursePayloads = [
        {
          code: 'C1',
          name: 'C1',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: prog1.id,
        },
        {
          code: 'C2',
          name: 'C2',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: prog1.id,
        },
        {
          code: 'C3',
          name: 'C3',
          credits: 2,
          semester: 3,
          courseType: 'elective',
          deliveryType: 'labwork',
          programId: prog1.id,
        },
        {
          code: 'C4',
          name: 'C4',
          credits: 3,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'theory',
          programId: prog2.id,
        },
        {
          code: 'C5',
          name: 'C5',
          credits: 3,
          semester: 2,
          courseType: 'mandatory',
          deliveryType: 'labwork',
          programId: prog2.id,
        },
        {
          code: 'C6',
          name: 'C6',
          credits: 2,
          semester: 1,
          courseType: 'elective',
          deliveryType: 'theory',
          programId: prog3.id,
        },
        {
          code: 'C7',
          name: 'C7',
          credits: 2,
          semester: 1,
          courseType: 'mandatory',
          deliveryType: 'labwork',
          programId: prog4.id,
        },
      ]
      for (const payload of coursePayloads) {
        await request(app.getHttpServer())
          .post('/courses')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
      }

      const courseDeleteRes = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          code: 'CDEL',
          name: 'Course Delete',
          credits: 2,
          semester: 1,
          courseType: 'elective',
          deliveryType: 'theory',
          programId: prog4.id,
        })

      await request(app.getHttpServer())
        .delete(`/courses/${courseDeleteRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const response = await request(app.getHttpServer())
        .get('/reports/courses')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          totalCourses: 7,
          byCourseType: {
            mandatory: 5,
            elective: 2,
          },
          byDeliveryType: {
            theory: 4,
            labwork: 3,
          },
          topFaculties: [
            { id: fac1.id, name: fac1.name, count: 3 },
            { id: fac2.id, name: fac2.name, count: 2 },
            { id: fac3.id, name: fac3.name, count: 1 },
          ],
          topPrograms: [
            {
              id: prog1.id,
              name: prog1.name,
              degreeLevel: prog1.degreeLevel,
              count: 3,
            },
            {
              id: prog2.id,
              name: prog2.name,
              degreeLevel: prog2.degreeLevel,
              count: 2,
            },
            {
              id: prog3.id,
              name: prog3.name,
              degreeLevel: prog3.degreeLevel,
              count: 1,
            },
          ],
        },
      })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        '/reports/courses',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/reports/courses')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
