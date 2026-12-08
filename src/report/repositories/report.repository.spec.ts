import { Test } from '@nestjs/testing'
import { DataSource } from 'typeorm'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { AppResult } from '../../common/app-result.js'
import { CourseDBEntity } from '../../common/database/entities/course.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { FunctionalTitleDBEntity } from '../../common/database/entities/functional-title.entity.js'
import { LecturerDBEntity } from '../../common/database/entities/lecturer.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { RankDBEntity } from '../../common/database/entities/rank.entity.js'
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
import { RankType } from '../../employment/entities/rank.entity.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  CourseReport,
  CoursesByCourseType,
  CoursesByDeliveryType,
  FacultyCourseUsageItem,
  ProgramCourseUsageItem,
} from '../entities/course-report.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
import {
  FacultyLecturerUsageItem,
  GuestLecturerReport,
  InternalLecturerReport,
  LecturersByAcademicDegree,
  LecturersByEmploymentStatus,
  ProgramLecturerUsageItem,
} from '../entities/lecturer-report.entity.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
import {
  RankReport,
  RanksByType,
  RankUsageItem,
} from '../entities/rank-report.entity.js'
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
      `TRUNCATE TABLE "courses", "staff", "lecturers", "functional_titles", "ranks", "programs", "faculties" RESTART IDENTITY CASCADE`,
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

  describe('getRankReport', () => {
    it('should return zeros and empty top lists when tables are empty', async () => {
      const result = await reportRepository.getRankReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new RankReport({
            totalRanks: 0,
            ranksByType: new RanksByType({ asn: 0, military: 0 }),
            topLecturerRanks: [],
            topStaffRanks: [],
          }),
        ),
      )
    })

    it('should count ranks by type and return top 3 separate lecturer and staff ranks omitting 0-count ranks', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const program = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      const asn1 = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Penata Muda (III/a)',
          shortName: 'Penda III/a',
          type: RankType.asn,
          createdBy: userDb.id,
        }),
      )
      const asn2 = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Penata (III/c)',
          shortName: 'Penta III/c',
          type: RankType.asn,
          createdBy: userDb.id,
        }),
      )
      const asnUnused = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Pembina (IV/a)',
          shortName: 'Pemb IV/a',
          type: RankType.asn,
          createdBy: userDb.id,
        }),
      )
      const mil1 = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Mayor',
          shortName: 'May',
          type: RankType.military,
          createdBy: userDb.id,
        }),
      )
      const mil2 = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Kolonel',
          shortName: 'Kol',
          type: RankType.military,
          createdBy: userDb.id,
        }),
      )
      expect(asnUnused.id).toBeDefined()

      // Lecturers: asn1 x3, mil1 x2, asn2 x1, mil2 x1 (tie on count=1 -> Kolonel before Penata (III/c))
      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L1',
          displayName: 'L1',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asn1.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L2',
          displayName: 'L2',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asn1.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L3',
          displayName: 'L3',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asn1.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L4',
          displayName: 'L4',
          programId: program.id,
          employmentStatus: EmploymentStatus.military,
          rankId: mil1.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L5',
          displayName: 'L5',
          programId: program.id,
          employmentStatus: EmploymentStatus.military,
          rankId: mil1.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L6',
          displayName: 'L6',
          programId: program.id,
          employmentStatus: EmploymentStatus.military,
          rankId: mil2.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L7',
          displayName: 'L7',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asn2.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      ])

      // Staff: mil2 x2, asn2 x1 (only 2 ranks used -> 0-count ranks omitted)
      await dataSource.manager.save([
        new StaffDBEntity({
          name: 'S1',
          displayName: 'S1',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.military,
          rankId: mil2.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'S2',
          displayName: 'S2',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.military,
          rankId: mil2.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'S3',
          displayName: 'S3',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: asn2.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getRankReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new RankReport({
            totalRanks: 5,
            ranksByType: new RanksByType({ asn: 3, military: 2 }),
            topLecturerRanks: [
              new RankUsageItem({
                id: asn1.id,
                name: asn1.name,
                shortName: asn1.shortName,
                type: RankType.asn,
                count: 3,
              }),
              new RankUsageItem({
                id: mil1.id,
                name: mil1.name,
                shortName: mil1.shortName,
                type: RankType.military,
                count: 2,
              }),
              new RankUsageItem({
                id: mil2.id,
                name: mil2.name,
                shortName: mil2.shortName,
                type: RankType.military,
                count: 1,
              }),
            ],
            topStaffRanks: [
              new RankUsageItem({
                id: mil2.id,
                name: mil2.name,
                shortName: mil2.shortName,
                type: RankType.military,
                count: 2,
              }),
              new RankUsageItem({
                id: asn2.id,
                name: asn2.name,
                shortName: asn2.shortName,
                type: RankType.asn,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })

    it('should exclude soft-deleted ranks, lecturers, and staff', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const program = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      const rankKeep = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Penata Muda (III/a)',
          shortName: 'Penda III/a',
          type: RankType.asn,
          createdBy: userDb.id,
        }),
      )
      const rankDelete = await dataSource.manager.save(
        new RankDBEntity({
          name: 'Mayor',
          shortName: 'May',
          type: RankType.military,
          createdBy: userDb.id,
        }),
      )

      const lecKeep = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Keep',
          displayName: 'L Keep',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: rankKeep.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )
      const lecDelete = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Delete',
          displayName: 'L Delete',
          programId: program.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: rankKeep.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Deleted Rank',
          displayName: 'L Deleted Rank',
          programId: program.id,
          employmentStatus: EmploymentStatus.military,
          rankId: rankDelete.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )

      const staffKeep = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'S Keep',
          displayName: 'S Keep',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: rankKeep.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
      const staffDelete = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'S Delete',
          displayName: 'S Delete',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: rankKeep.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )

      expect(lecKeep.id).toBeDefined()
      expect(staffKeep.id).toBeDefined()

      await dataSource.manager.softRemove(rankDelete)
      await dataSource.manager.softRemove(lecDelete)
      await dataSource.manager.softRemove(staffDelete)

      const result = await reportRepository.getRankReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new RankReport({
            totalRanks: 1,
            ranksByType: new RanksByType({ asn: 1, military: 0 }),
            topLecturerRanks: [
              new RankUsageItem({
                id: rankKeep.id,
                name: rankKeep.name,
                shortName: rankKeep.shortName,
                type: RankType.asn,
                count: 1,
              }),
            ],
            topStaffRanks: [
              new RankUsageItem({
                id: rankKeep.id,
                name: rankKeep.name,
                shortName: rankKeep.shortName,
                type: RankType.asn,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })
  })

  describe('getFunctionalTitleReport', () => {
    it('should return 0 and empty top lists when tables are empty', async () => {
      const result = await reportRepository.getFunctionalTitleReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FunctionalTitleReport({
            totalFunctionalTitles: 0,
            topLecturerFunctionalTitles: [],
            topStaffFunctionalTitles: [],
          }),
        ),
      )
    })

    it('should return top 3 internal lecturer and staff functional titles omitting guest lecturers and 0-count titles', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const program = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      const ft1 = await dataSource.manager.save(
        new FunctionalTitleDBEntity({ name: 'Lektor', createdBy: userDb.id }),
      )
      const ft2 = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Asisten Ahli',
          createdBy: userDb.id,
        }),
      )
      const ft3 = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Guru Besar',
          createdBy: userDb.id,
        }),
      )
      const ft4 = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Lektor Kepala',
          createdBy: userDb.id,
        }),
      )
      const ftUnused = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Pranata Komputer',
          createdBy: userDb.id,
        }),
      )

      // Internal lecturers: ft1 x3, ft3 x2, ft2 x1, ft4 x1 (tie on 1 -> Asisten Ahli before Lektor Kepala)
      // Guest lecturer with ft2 MUST NOT be counted
      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L1',
          displayName: 'L1',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft1.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L2',
          displayName: 'L2',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft1.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L3',
          displayName: 'L3',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft1.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L4',
          displayName: 'L4',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft3.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L5',
          displayName: 'L5',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft3.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L6',
          displayName: 'L6',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft2.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L7',
          displayName: 'L7',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft4.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest 1',
          displayName: 'Guest 1',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: ft2.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest 2',
          displayName: 'Guest 2',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: ft2.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      ])

      // Staff: ftUnused x2, ft4 x1 (only 2 functional titles used -> others omitted)
      await dataSource.manager.save([
        new StaffDBEntity({
          name: 'S1',
          displayName: 'S1',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftUnused.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'S2',
          displayName: 'S2',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftUnused.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new StaffDBEntity({
          name: 'S3',
          displayName: 'S3',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ft4.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getFunctionalTitleReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FunctionalTitleReport({
            totalFunctionalTitles: 5,
            topLecturerFunctionalTitles: [
              new FunctionalTitleUsageItem({
                id: ft1.id,
                name: ft1.name,
                count: 3,
              }),
              new FunctionalTitleUsageItem({
                id: ft3.id,
                name: ft3.name,
                count: 2,
              }),
              new FunctionalTitleUsageItem({
                id: ft2.id,
                name: ft2.name,
                count: 1,
              }),
            ],
            topStaffFunctionalTitles: [
              new FunctionalTitleUsageItem({
                id: ftUnused.id,
                name: ftUnused.name,
                count: 2,
              }),
              new FunctionalTitleUsageItem({
                id: ft4.id,
                name: ft4.name,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })

    it('should exclude soft-deleted functional titles, lecturers, and staff', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const program = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      const ftKeep = await dataSource.manager.save(
        new FunctionalTitleDBEntity({ name: 'Lektor', createdBy: userDb.id }),
      )
      const ftDelete = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Deleted Title',
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Keep',
          displayName: 'L Keep',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftKeep.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )
      const lecDelete = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Delete',
          displayName: 'L Delete',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftKeep.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L Deleted FT',
          displayName: 'L Deleted FT',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftDelete.id,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save(
        new StaffDBEntity({
          name: 'S Keep',
          displayName: 'S Keep',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftKeep.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
      const staffDelete = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'S Delete',
          displayName: 'S Delete',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: ftKeep.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.softRemove(ftDelete)
      await dataSource.manager.softRemove(lecDelete)
      await dataSource.manager.softRemove(staffDelete)

      const result = await reportRepository.getFunctionalTitleReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new FunctionalTitleReport({
            totalFunctionalTitles: 1,
            topLecturerFunctionalTitles: [
              new FunctionalTitleUsageItem({
                id: ftKeep.id,
                name: ftKeep.name,
                count: 1,
              }),
            ],
            topStaffFunctionalTitles: [
              new FunctionalTitleUsageItem({
                id: ftKeep.id,
                name: ftKeep.name,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })
  })

  describe('getInternalLecturerReport', () => {
    it('should return zeros and empty top lists when tables are empty', async () => {
      const result = await reportRepository.getInternalLecturerReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new InternalLecturerReport({
            total: 0,
            byEmploymentStatus: new LecturersByEmploymentStatus({
              asn: 0,
              military: 0,
              contract: 0,
            }),
            byAcademicDegree: new LecturersByAcademicDegree({
              bachelor: 0,
              master: 0,
              doctorate: 0,
            }),
            topFaculties: [],
            topPrograms: [],
          }),
        ),
      )
    })

    it('should count internal lecturers by status and degree, and return top 3 faculties and programs omitting 0-count and guest lecturers', async () => {
      const fac1 = new FacultyDBEntity()
      fac1.name = 'Engineering'
      fac1.createdBy = userDb.id
      await dataSource.manager.save(fac1)

      const fac2 = new FacultyDBEntity()
      fac2.name = 'Science'
      fac2.createdBy = userDb.id
      await dataSource.manager.save(fac2)

      const fac3 = new FacultyDBEntity()
      fac3.name = 'Arts'
      fac3.createdBy = userDb.id
      await dataSource.manager.save(fac3)

      const fac4 = new FacultyDBEntity()
      fac4.name = 'Medicine'
      fac4.createdBy = userDb.id
      await dataSource.manager.save(fac4)

      const facUnused = new FacultyDBEntity()
      facUnused.name = 'Law'
      facUnused.createdBy = userDb.id
      await dataSource.manager.save(facUnused)

      const prog1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac1.id,
          createdBy: userDb.id,
        }),
      )
      const prog2 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Mathematics',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: fac2.id,
          createdBy: userDb.id,
        }),
      )
      const prog3 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Design',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac3.id,
          createdBy: userDb.id,
        }),
      )
      const prog4 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Nursing',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac4.id,
          createdBy: userDb.id,
        }),
      )
      const progUnused = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Civil Law',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facUnused.id,
          createdBy: userDb.id,
        }),
      )
      expect(progUnused.id).toBeDefined()

      // fac1/prog1: 3 internal (asn/master x2, military/doctorate x1)
      // fac2/prog2: 2 internal (contract/master x1, contract/bachelor x1)
      // fac3/prog3: 1 internal (asn/doctorate x1)
      // fac4/prog4: 1 internal (contract/master x1)
      // Tie on count=1 between Arts/Design and Medicine/Nursing -> Arts/Design wins alphabetically
      // Plus 2 guest lecturers (must be excluded)
      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L1',
          displayName: 'L1',
          programId: prog1.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L2',
          displayName: 'L2',
          programId: prog1.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L3',
          displayName: 'L3',
          programId: prog1.id,
          employmentStatus: EmploymentStatus.military,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L4',
          displayName: 'L4',
          programId: prog2.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L5',
          displayName: 'L5',
          programId: prog2.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L6',
          displayName: 'L6',
          programId: prog3.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'L7',
          displayName: 'L7',
          programId: prog4.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'G1',
          displayName: 'G1',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'G2',
          displayName: 'G2',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getInternalLecturerReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new InternalLecturerReport({
            total: 7,
            byEmploymentStatus: new LecturersByEmploymentStatus({
              asn: 3,
              military: 1,
              contract: 3,
            }),
            byAcademicDegree: new LecturersByAcademicDegree({
              bachelor: 1,
              master: 4,
              doctorate: 2,
            }),
            topFaculties: [
              new FacultyLecturerUsageItem({
                id: fac1.id,
                name: fac1.name,
                count: 3,
              }),
              new FacultyLecturerUsageItem({
                id: fac2.id,
                name: fac2.name,
                count: 2,
              }),
              new FacultyLecturerUsageItem({
                id: fac3.id,
                name: fac3.name,
                count: 1,
              }),
            ],
            topPrograms: [
              new ProgramLecturerUsageItem({
                id: prog1.id,
                name: prog1.name,
                degreeLevel: prog1.degreeLevel,
                count: 3,
              }),
              new ProgramLecturerUsageItem({
                id: prog2.id,
                name: prog2.name,
                degreeLevel: prog2.degreeLevel,
                count: 2,
              }),
              new ProgramLecturerUsageItem({
                id: prog3.id,
                name: prog3.name,
                degreeLevel: prog3.degreeLevel,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })

    it('should exclude soft-deleted lecturers, programs, and faculties', async () => {
      const facKeep = new FacultyDBEntity()
      facKeep.name = 'Engineering'
      facKeep.createdBy = userDb.id
      await dataSource.manager.save(facKeep)

      const facDelete = new FacultyDBEntity()
      facDelete.name = 'Deleted Faculty'
      facDelete.createdBy = userDb.id
      await dataSource.manager.save(facDelete)

      const progKeep = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facKeep.id,
          createdBy: userDb.id,
        }),
      )
      const progDelete = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Deleted Program',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: facKeep.id,
          createdBy: userDb.id,
        }),
      )
      const progUnderDeletedFac = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Under Deleted Faculty',
          degreeLevel: ProgramDegreeLevel.doctorate,
          facultyId: facDelete.id,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Keep',
          displayName: 'Keep',
          programId: progKeep.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
      const lecDelete = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Delete Me',
          displayName: 'Delete Me',
          programId: progKeep.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Under Deleted Prog',
          displayName: 'Under Deleted Prog',
          programId: progDelete.id,
          employmentStatus: EmploymentStatus.military,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Under Deleted Fac',
          displayName: 'Under Deleted Fac',
          programId: progUnderDeletedFac.id,
          employmentStatus: EmploymentStatus.military,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      ])

      await dataSource.manager.softRemove(lecDelete)
      await dataSource.manager.softRemove(progDelete)
      await dataSource.manager.softRemove(facDelete)

      const result = await reportRepository.getInternalLecturerReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new InternalLecturerReport({
            total: 3,
            byEmploymentStatus: new LecturersByEmploymentStatus({
              asn: 1,
              military: 2,
              contract: 0,
            }),
            byAcademicDegree: new LecturersByAcademicDegree({
              bachelor: 2,
              master: 0,
              doctorate: 1,
            }),
            topFaculties: [
              new FacultyLecturerUsageItem({
                id: facKeep.id,
                name: facKeep.name,
                count: 1,
              }),
            ],
            topPrograms: [
              new ProgramLecturerUsageItem({
                id: progKeep.id,
                name: progKeep.name,
                degreeLevel: progKeep.degreeLevel,
                count: 1,
              }),
              new ProgramLecturerUsageItem({
                id: progUnderDeletedFac.id,
                name: progUnderDeletedFac.name,
                degreeLevel: progUnderDeletedFac.degreeLevel,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })
  })

  describe('getGuestLecturerReport', () => {
    it('should return zeros when tables are empty', async () => {
      const result = await reportRepository.getGuestLecturerReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new GuestLecturerReport({
            total: 0,
            byAcademicDegree: new LecturersByAcademicDegree({
              bachelor: 0,
              master: 0,
              doctorate: 0,
            }),
          }),
        ),
      )
    })

    it('should count active guest lecturers by academic degree excluding internal and soft-deleted lecturers', async () => {
      const faculty = new FacultyDBEntity()
      faculty.name = 'Engineering'
      faculty.createdBy = userDb.id
      await dataSource.manager.save(faculty)

      const program = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty.id,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save([
        new LecturerDBEntity({
          type: LecturerType.internal,
          name: 'Internal',
          displayName: 'Internal',
          programId: program.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest Master',
          displayName: 'Guest Master',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest Doc 1',
          displayName: 'Guest Doc 1',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest Doc 2',
          displayName: 'Guest Doc 2',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      ])

      const guestDelete = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest Delete',
          displayName: 'Guest Delete',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.softRemove(guestDelete)

      const result = await reportRepository.getGuestLecturerReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new GuestLecturerReport({
            total: 3,
            byAcademicDegree: new LecturersByAcademicDegree({
              bachelor: 0,
              master: 1,
              doctorate: 2,
            }),
          }),
        ),
      )
    })
  })

  describe('getCourseReport', () => {
    it('should return zeros and empty top lists when tables are empty', async () => {
      const result = await reportRepository.getCourseReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseReport({
            totalCourses: 0,
            byCourseType: new CoursesByCourseType({
              mandatory: 0,
              elective: 0,
            }),
            byDeliveryType: new CoursesByDeliveryType({
              theory: 0,
              labwork: 0,
            }),
            topFaculties: [],
            topPrograms: [],
          }),
        ),
      )
    })

    it('should count courses by courseType and deliveryType, and return top 3 faculties and programs omitting 0-count units', async () => {
      const fac1 = new FacultyDBEntity()
      fac1.name = 'Engineering'
      fac1.createdBy = userDb.id
      await dataSource.manager.save(fac1)

      const fac2 = new FacultyDBEntity()
      fac2.name = 'Science'
      fac2.createdBy = userDb.id
      await dataSource.manager.save(fac2)

      const fac3 = new FacultyDBEntity()
      fac3.name = 'Arts'
      fac3.createdBy = userDb.id
      await dataSource.manager.save(fac3)

      const fac4 = new FacultyDBEntity()
      fac4.name = 'Medicine'
      fac4.createdBy = userDb.id
      await dataSource.manager.save(fac4)

      const facUnused = new FacultyDBEntity()
      facUnused.name = 'Law'
      facUnused.createdBy = userDb.id
      await dataSource.manager.save(facUnused)

      const prog1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac1.id,
          createdBy: userDb.id,
        }),
      )
      const prog2 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Mathematics',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: fac2.id,
          createdBy: userDb.id,
        }),
      )
      const prog3 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Design',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac3.id,
          createdBy: userDb.id,
        }),
      )
      const prog4 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Nursing',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: fac4.id,
          createdBy: userDb.id,
        }),
      )
      const progUnused = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Civil Law',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facUnused.id,
          createdBy: userDb.id,
        }),
      )
      expect(progUnused.id).toBeDefined()

      // fac1/prog1: 3 courses (mandatory/theory x2, elective/labwork x1)
      // fac2/prog2: 2 courses (mandatory/theory x1, mandatory/labwork x1)
      // fac3/prog3: 1 course (elective/theory x1)
      // fac4/prog4: 1 course (mandatory/labwork x1) -> Arts/Design beats Medicine/Nursing alphabetically
      await dataSource.manager.save([
        new CourseDBEntity({
          code: 'C1',
          name: 'C1',
          credits: 3,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: prog1.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C2',
          name: 'C2',
          credits: 3,
          semester: 2,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: prog1.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C3',
          name: 'C3',
          credits: 2,
          semester: 3,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.labwork,
          programId: prog1.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C4',
          name: 'C4',
          credits: 3,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: prog2.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C5',
          name: 'C5',
          credits: 3,
          semester: 2,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.labwork,
          programId: prog2.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C6',
          name: 'C6',
          credits: 2,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: prog3.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'C7',
          name: 'C7',
          credits: 2,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.labwork,
          programId: prog4.id,
          createdBy: userDb.id,
        }),
      ])

      const result = await reportRepository.getCourseReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseReport({
            totalCourses: 7,
            byCourseType: new CoursesByCourseType({
              mandatory: 5,
              elective: 2,
            }),
            byDeliveryType: new CoursesByDeliveryType({
              theory: 4,
              labwork: 3,
            }),
            topFaculties: [
              new FacultyCourseUsageItem({
                id: fac1.id,
                name: fac1.name,
                count: 3,
              }),
              new FacultyCourseUsageItem({
                id: fac2.id,
                name: fac2.name,
                count: 2,
              }),
              new FacultyCourseUsageItem({
                id: fac3.id,
                name: fac3.name,
                count: 1,
              }),
            ],
            topPrograms: [
              new ProgramCourseUsageItem({
                id: prog1.id,
                name: prog1.name,
                degreeLevel: prog1.degreeLevel,
                count: 3,
              }),
              new ProgramCourseUsageItem({
                id: prog2.id,
                name: prog2.name,
                degreeLevel: prog2.degreeLevel,
                count: 2,
              }),
              new ProgramCourseUsageItem({
                id: prog3.id,
                name: prog3.name,
                degreeLevel: prog3.degreeLevel,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })

    it('should exclude soft-deleted courses, programs, and faculties', async () => {
      const facKeep = new FacultyDBEntity()
      facKeep.name = 'Engineering'
      facKeep.createdBy = userDb.id
      await dataSource.manager.save(facKeep)

      const facDelete = new FacultyDBEntity()
      facDelete.name = 'Deleted Faculty'
      facDelete.createdBy = userDb.id
      await dataSource.manager.save(facDelete)

      const progKeep = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facKeep.id,
          createdBy: userDb.id,
        }),
      )
      const progDelete = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Deleted Program',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: facKeep.id,
          createdBy: userDb.id,
        }),
      )
      const progUnderDeletedFac = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Under Deleted Faculty',
          degreeLevel: ProgramDegreeLevel.doctorate,
          facultyId: facDelete.id,
          createdBy: userDb.id,
        }),
      )

      await dataSource.manager.save(
        new CourseDBEntity({
          code: 'KEEP1',
          name: 'Keep 1',
          credits: 3,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.theory,
          programId: progKeep.id,
          createdBy: userDb.id,
        }),
      )
      const courseDelete = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'DEL1',
          name: 'Delete Me',
          credits: 3,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.labwork,
          programId: progKeep.id,
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.save([
        new CourseDBEntity({
          code: 'DELPROG',
          name: 'Under Deleted Prog',
          credits: 2,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.labwork,
          programId: progDelete.id,
          createdBy: userDb.id,
        }),
        new CourseDBEntity({
          code: 'DELFAC',
          name: 'Under Deleted Fac',
          credits: 2,
          semester: 1,
          courseType: CourseType.mandatory,
          deliveryType: CourseDeliveryType.labwork,
          programId: progUnderDeletedFac.id,
          createdBy: userDb.id,
        }),
      ])

      await dataSource.manager.softRemove(courseDelete)
      await dataSource.manager.softRemove(progDelete)
      await dataSource.manager.softRemove(facDelete)

      const result = await reportRepository.getCourseReport()

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseReport({
            totalCourses: 3,
            byCourseType: new CoursesByCourseType({
              mandatory: 2,
              elective: 1,
            }),
            byDeliveryType: new CoursesByDeliveryType({
              theory: 1,
              labwork: 2,
            }),
            topFaculties: [
              new FacultyCourseUsageItem({
                id: facKeep.id,
                name: facKeep.name,
                count: 1,
              }),
            ],
            topPrograms: [
              new ProgramCourseUsageItem({
                id: progKeep.id,
                name: progKeep.name,
                degreeLevel: progKeep.degreeLevel,
                count: 1,
              }),
              new ProgramCourseUsageItem({
                id: progUnderDeletedFac.id,
                name: progUnderDeletedFac.name,
                degreeLevel: progUnderDeletedFac.degreeLevel,
                count: 1,
              }),
            ],
          }),
        ),
      )
    })
  })
})
