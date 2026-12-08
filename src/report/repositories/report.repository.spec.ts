import { Test } from '@nestjs/testing'
import { DataSource } from 'typeorm'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { AppResult } from '../../common/app-result.js'
import { CourseDBEntity } from '../../common/database/entities/course.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { LecturerDBEntity } from '../../common/database/entities/lecturer.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { StaffDBEntity } from '../../common/database/entities/staff.entity.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import {
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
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
      `TRUNCATE TABLE "courses", "staff", "lecturers", "programs", "faculties" RESTART IDENTITY CASCADE`,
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

  describe('getProgramReport', () => {
    it('should return all zeros when tables are empty', async () => {
      const result = await reportRepository.getProgramReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new ProgramReport({
            totalPrograms: 0,
            programsByDegreeLevel: new ProgramsByDegreeLevel({
              bachelor: 0,
              master: 0,
              doctorate: 0,
            }),
            totalCourses: 0,
            totalInternalLecturers: 0,
            totalProgramStaff: 0,
          }),
        ),
      )
    })

    it('should count programs by degree level, courses, internal lecturers (excluding guest), and program-scoped staff only', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const bachelorOne = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Civil Engineering',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )
      const masterProgram = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Master of Informatics',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Doctorate of Engineering',
          degreeLevel: ProgramDegreeLevel.doctorate,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save([
        new CourseDBEntity({
          code: 'CS101',
          name: 'Algorithms',
          credits: 3,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: bachelorOne.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'CS501',
          name: 'Advanced AI',
          credits: 3,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.labwork,
          programId: masterProgram.id,
          createdBy: userDb.id,
        }),
      ])

      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Budi',
          displayName: 'Dr. Budi',
          programId: bachelorOne.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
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
          displayName: 'University Staff',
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
          displayName: 'Faculty Staff',
          facultyId: faculty.id,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'Program Staff',
          displayName: 'Program Staff',
          facultyId: null,
          programId: bachelorOne.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getProgramReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new ProgramReport({
            totalPrograms: 4,
            programsByDegreeLevel: new ProgramsByDegreeLevel({
              bachelor: 2,
              master: 1,
              doctorate: 1,
            }),
            totalCourses: 2,
            totalInternalLecturers: 1,
            totalProgramStaff: 1,
          }),
        ),
      )
    })

    it('should exclude soft-deleted programs, courses, internal lecturers, and program staff', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const bachelorKeep = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )
      const bachelorDelete = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Deleted Bachelor',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      const courseKeep = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS101',
          name: 'Algorithms',
          credits: 3,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: bachelorKeep.id,
          createdBy: userDb.id,
        }),
      )
      const courseDelete = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS102',
          name: 'Deleted Course',
          credits: 2,
          semester: 2,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: bachelorKeep.id,
          createdBy: userDb.id,
        }),
      )

      const lecturerKeep = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Budi',
          displayName: 'Dr. Budi',
          programId: bachelorKeep.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
      const lecturerDelete = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Deleted Lecturer',
          displayName: 'Deleted Lecturer',
          programId: bachelorKeep.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )

      const staffKeep = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Keep Staff',
          displayName: 'Keep Staff',
          facultyId: null,
          programId: bachelorKeep.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
      const staffDelete = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Deleted Staff',
          displayName: 'Deleted Staff',
          facultyId: null,
          programId: bachelorKeep.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )

      expect(courseKeep.id).toBeDefined()
      expect(lecturerKeep.id).toBeDefined()
      expect(staffKeep.id).toBeDefined()

      await dataSource.manager.softRemove(bachelorDelete)
      await dataSource.manager.softRemove(courseDelete)
      await dataSource.manager.softRemove(lecturerDelete)
      await dataSource.manager.softRemove(staffDelete)

      const result = await reportRepository.getProgramReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new ProgramReport({
            totalPrograms: 1,
            programsByDegreeLevel: new ProgramsByDegreeLevel({
              bachelor: 1,
              master: 0,
              doctorate: 0,
            }),
            totalCourses: 1,
            totalInternalLecturers: 1,
            totalProgramStaff: 1,
          }),
        ),
      )
    })
  })
})
