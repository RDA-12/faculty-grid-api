import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { RankType } from '../../employment/entities/rank.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { User } from '../../user/entities/user.entity.js'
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
import { GetCourseReportUseCase } from '../use-cases/get-course-report.use-case.js'
import { GetFacultyReportUseCase } from '../use-cases/get-faculty-report.use-case.js'
import { GetFunctionalTitleReportUseCase } from '../use-cases/get-functional-title-report.use-case.js'
import { GetGuestLecturerReportUseCase } from '../use-cases/get-guest-lecturer-report.use-case.js'
import { GetInternalLecturerReportUseCase } from '../use-cases/get-internal-lecturer-report.use-case.js'
import { GetProgramReportUseCase } from '../use-cases/get-program-report.use-case.js'
import { GetRankReportUseCase } from '../use-cases/get-rank-report.use-case.js'
import { ReportController } from './report.controller.js'
import {
  CourseReportOut,
  FacultyReportOut,
  FunctionalTitleReportOut,
  GuestLecturerReportOut,
  InternalLecturerReportOut,
  ProgramReportOut,
  RankReportOut,
} from './report.dto.js'

describe('ReportController', () => {
  const user = new User({
    id: 'user-id',
    name: 'Admin',
    email: 'admin@example.com',
  })
  const report = new FacultyReport({
    totalFaculties: 3,
    totalPrograms: 12,
    totalInternalLecturers: 45,
    totalStaff: 20,
  })
  const reportOut = FacultyReportOut.fromFacultyReport(report)
  const programReport = new ProgramReport({
    totalPrograms: 12,
    programsByDegreeLevel: new ProgramsByDegreeLevel({
      bachelor: 8,
      master: 3,
      doctorate: 1,
    }),
    totalCourses: 180,
    totalInternalLecturers: 45,
    totalProgramStaff: 10,
  })
  const programReportOut = ProgramReportOut.fromProgramReport(programReport)
  const rankReport = new RankReport({
    totalRanks: 18,
    ranksByType: new RanksByType({ asn: 10, military: 8 }),
    topLecturerRanks: [
      new RankUsageItem({
        id: 'rank-1',
        name: 'Penata Muda (III/a)',
        shortName: 'Penda III/a',
        type: RankType.asn,
        count: 12,
      }),
    ],
    topStaffRanks: [
      new RankUsageItem({
        id: 'rank-2',
        name: 'Mayor',
        shortName: 'May',
        type: RankType.military,
        count: 6,
      }),
    ],
  })
  const rankReportOut = RankReportOut.fromRankReport(rankReport)
  const functionalTitleReport = new FunctionalTitleReport({
    totalFunctionalTitles: 6,
    topLecturerFunctionalTitles: [
      new FunctionalTitleUsageItem({
        id: 'ft-1',
        name: 'Lektor',
        count: 15,
      }),
    ],
    topStaffFunctionalTitles: [
      new FunctionalTitleUsageItem({
        id: 'ft-2',
        name: 'Pranata Komputer',
        count: 8,
      }),
    ],
  })
  const functionalTitleReportOut =
    FunctionalTitleReportOut.fromFunctionalTitleReport(functionalTitleReport)
  const internalLecturerReport = new InternalLecturerReport({
    total: 45,
    byEmploymentStatus: new LecturersByEmploymentStatus({
      asn: 20,
      military: 10,
      contract: 15,
    }),
    byAcademicDegree: new LecturersByAcademicDegree({
      bachelor: 5,
      master: 30,
      doctorate: 10,
    }),
    topFaculties: [
      new FacultyLecturerUsageItem({
        id: 'fac-1',
        name: 'Engineering',
        count: 25,
      }),
    ],
    topPrograms: [
      new ProgramLecturerUsageItem({
        id: 'prog-1',
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        count: 12,
      }),
    ],
  })
  const internalLecturerReportOut =
    InternalLecturerReportOut.fromInternalLecturerReport(internalLecturerReport)
  const guestLecturerReport = new GuestLecturerReport({
    total: 5,
    byAcademicDegree: new LecturersByAcademicDegree({
      bachelor: 0,
      master: 2,
      doctorate: 3,
    }),
  })
  const guestLecturerReportOut =
    GuestLecturerReportOut.fromGuestLecturerReport(guestLecturerReport)
  const courseReport = new CourseReport({
    totalCourses: 180,
    byCourseType: new CoursesByCourseType({
      mandatory: 130,
      elective: 50,
    }),
    byDeliveryType: new CoursesByDeliveryType({
      theory: 140,
      labwork: 40,
    }),
    topFaculties: [
      new FacultyCourseUsageItem({
        id: 'fac-1',
        name: 'Engineering',
        count: 80,
      }),
    ],
    topPrograms: [
      new ProgramCourseUsageItem({
        id: 'prog-1',
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        count: 45,
      }),
    ],
  })
  const courseReportOut = CourseReportOut.fromCourseReport(courseReport)

  let getFacultyReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getProgramReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRankReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getInternalLecturerReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getGuestLecturerReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let reportController: ReportController

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ReportController],
      providers: [
        {
          provide: GetFacultyReportUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(report)),
          },
        },
        {
          provide: GetProgramReportUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(programReport)),
          },
        },
        {
          provide: GetRankReportUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(rankReport)),
          },
        },
        {
          provide: GetFunctionalTitleReportUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitleReport)),
          },
        },
        {
          provide: GetInternalLecturerReportUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(internalLecturerReport)),
          },
        },
        {
          provide: GetGuestLecturerReportUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(guestLecturerReport)),
          },
        },
        {
          provide: GetCourseReportUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(courseReport)),
          },
        },
      ],
    }).compile()

    getFacultyReportUseCase = moduleRef.get(GetFacultyReportUseCase)
    getProgramReportUseCase = moduleRef.get(GetProgramReportUseCase)
    getRankReportUseCase = moduleRef.get(GetRankReportUseCase)
    getFunctionalTitleReportUseCase = moduleRef.get(
      GetFunctionalTitleReportUseCase,
    )
    getInternalLecturerReportUseCase = moduleRef.get(
      GetInternalLecturerReportUseCase,
    )
    getGuestLecturerReportUseCase = moduleRef.get(GetGuestLecturerReportUseCase)
    getCourseReportUseCase = moduleRef.get(GetCourseReportUseCase)
    reportController = moduleRef.get(ReportController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('getFacultyReport', () => {
    it('calls GetFacultyReportUseCase once', async () => {
      await reportController.getFacultyReport(user)

      expect(getFacultyReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return FacultyReportOut when GetFacultyReportUseCase succeeds', async () => {
      const result = await reportController.getFacultyReport(user)

      expect(result).toStrictEqual(AppResult.success(reportOut))
    })

    it('should return failed when GetFacultyReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getFacultyReportUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await reportController.getFacultyReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getProgramReport', () => {
    it('calls GetProgramReportUseCase once', async () => {
      await reportController.getProgramReport(user)

      expect(getProgramReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return ProgramReportOut when GetProgramReportUseCase succeeds', async () => {
      const result = await reportController.getProgramReport(user)

      expect(result).toStrictEqual(AppResult.success(programReportOut))
    })

    it('should return failed when GetProgramReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getProgramReportUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await reportController.getProgramReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getRankReport', () => {
    it('calls GetRankReportUseCase once', async () => {
      await reportController.getRankReport(user)

      expect(getRankReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return RankReportOut when GetRankReportUseCase succeeds', async () => {
      const result = await reportController.getRankReport(user)

      expect(result).toStrictEqual(AppResult.success(rankReportOut))
    })

    it('should return failed when GetRankReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getRankReportUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await reportController.getRankReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getFunctionalTitleReport', () => {
    it('calls GetFunctionalTitleReportUseCase once', async () => {
      await reportController.getFunctionalTitleReport(user)

      expect(getFunctionalTitleReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return FunctionalTitleReportOut when GetFunctionalTitleReportUseCase succeeds', async () => {
      const result = await reportController.getFunctionalTitleReport(user)

      expect(result).toStrictEqual(AppResult.success(functionalTitleReportOut))
    })

    it('should return failed when GetFunctionalTitleReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(
        getFunctionalTitleReportUseCase,
        'execute',
      ).mockResolvedValueOnce(AppResult.failed(e))

      const result = await reportController.getFunctionalTitleReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getInternalLecturerReport', () => {
    it('calls GetInternalLecturerReportUseCase once', async () => {
      await reportController.getInternalLecturerReport(user)

      expect(getInternalLecturerReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return InternalLecturerReportOut when GetInternalLecturerReportUseCase succeeds', async () => {
      const result = await reportController.getInternalLecturerReport(user)

      expect(result).toStrictEqual(AppResult.success(internalLecturerReportOut))
    })

    it('should return failed when GetInternalLecturerReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(
        getInternalLecturerReportUseCase,
        'execute',
      ).mockResolvedValueOnce(AppResult.failed(e))

      const result = await reportController.getInternalLecturerReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getGuestLecturerReport', () => {
    it('calls GetGuestLecturerReportUseCase once', async () => {
      await reportController.getGuestLecturerReport(user)

      expect(getGuestLecturerReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return GuestLecturerReportOut when GetGuestLecturerReportUseCase succeeds', async () => {
      const result = await reportController.getGuestLecturerReport(user)

      expect(result).toStrictEqual(AppResult.success(guestLecturerReportOut))
    })

    it('should return failed when GetGuestLecturerReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getGuestLecturerReportUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await reportController.getGuestLecturerReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCourseReport', () => {
    it('calls GetCourseReportUseCase once', async () => {
      await reportController.getCourseReport(user)

      expect(getCourseReportUseCase.execute).toHaveBeenCalledTimes(1)
    })

    it('should return CourseReportOut when GetCourseReportUseCase succeeds', async () => {
      const result = await reportController.getCourseReport(user)

      expect(result).toStrictEqual(AppResult.success(courseReportOut))
    })

    it('should return failed when GetCourseReportUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getCourseReportUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await reportController.getCourseReport(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
