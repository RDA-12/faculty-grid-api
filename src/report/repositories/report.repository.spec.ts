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
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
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
})
