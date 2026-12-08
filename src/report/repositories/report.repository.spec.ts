import { Test } from '@nestjs/testing'
import { DataSource } from 'typeorm'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { AppResult } from '../../common/app-result.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { LecturerDBEntity } from '../../common/database/entities/lecturer.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { StaffDBEntity } from '../../common/database/entities/staff.entity.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import { ReportRepository } from './report.repository.js'

describe('ReportRepository', () => {
  let userDb: UserDBEntity
  let dataSource: DataSource
  let reportRepository: ReportRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        ReportRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)

    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'Admin'
    insertUserDb.email = 'admin@example.com'
    userDb = await dataSource.manager.save(insertUserDb)

    reportRepository = moduleRef.get(ReportRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      `TRUNCATE TABLE "staff", "lecturers", "programs", "faculties" RESTART IDENTITY CASCADE`,
    )
  })

  describe('getFacultyReport', () => {
    it('should return all zeros when tables are empty', async () => {
      const result = await reportRepository.getFacultyReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FacultyReport({
            totalFaculties: 0,
            totalPrograms: 0,
            totalInternalLecturers: 0,
            totalStaff: 0,
          }),
        ),
      )
    })

    it('should count active faculties, programs, internal lecturers (excluding guest), and staff across all scopes', async () => {
      const faculty1 = new FacultyDBEntity()
      faculty1.name = 'Engineering'
      faculty1.createdBy = userDb.id
      await dataSource.manager.save(faculty1)

      const faculty2 = new FacultyDBEntity()
      faculty2.name = 'Science'
      faculty2.createdBy = userDb.id
      await dataSource.manager.save(faculty2)

      const program1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty1.id,
          createdBy: userDb.id,
        }),
      )
      const program2 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Mathematics',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: faculty2.id,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Budi',
          displayName: 'Dr. Budi',
          programId: program1.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Siti',
          displayName: 'Siti, M.T.',
          programId: program2.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Tamu',
          displayName: 'Dr. Tamu',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      ])

      await dataSource.manager.save([
        new StaffDBEntity({
          name: 'University Staff',
          displayName: 'University Staff, S.Kom.',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'Faculty Staff',
          displayName: 'Faculty Staff, S.T.',
          facultyId: faculty1.id,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'Program Staff',
          displayName: 'Program Staff, S.Si.',
          facultyId: null,
          programId: program2.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getFacultyReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FacultyReport({
            totalFaculties: 2,
            totalPrograms: 2,
            totalInternalLecturers: 2,
            totalStaff: 3,
          }),
        ),
      )
    })

    it('should exclude soft-deleted faculties, programs, internal lecturers, and staff', async () => {
      const faculty1 = new FacultyDBEntity()
      faculty1.name = 'Engineering'
      faculty1.createdBy = userDb.id
      await dataSource.manager.save(faculty1)

      const faculty2 = new FacultyDBEntity()
      faculty2.name = 'Science'
      faculty2.createdBy = userDb.id
      await dataSource.manager.save(faculty2)

      const program1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty1.id,
          createdBy: userDb.id,
        }),
      )
      const program2 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Mathematics',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: faculty1.id,
          createdBy: userDb.id,
        }),
      )

      const lecturer1 = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Budi',
          displayName: 'Dr. Budi',
          programId: program1.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Siti',
          displayName: 'Siti, M.T.',
          programId: program1.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )

      const staff1 = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Staff One',
          displayName: 'Staff One',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Staff Two',
          displayName: 'Staff Two',
          facultyId: faculty1.id,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.softRemove(faculty2)
      await dataSource.manager.softRemove(program2)
      await dataSource.manager.softRemove(lecturer1)
      await dataSource.manager.softRemove(staff1)

      const result = await reportRepository.getFacultyReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FacultyReport({
            totalFaculties: 1,
            totalPrograms: 1,
            totalInternalLecturers: 1,
            totalStaff: 1,
          }),
        ),
      )
    })
  })
})
