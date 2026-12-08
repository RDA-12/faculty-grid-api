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
})
