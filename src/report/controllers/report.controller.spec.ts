import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { User } from '../../user/entities/user.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
import { GetFacultyReportUseCase } from '../use-cases/get-faculty-report.use-case.js'
import { GetProgramReportUseCase } from '../use-cases/get-program-report.use-case.js'
import { ReportController } from './report.controller.js'
import { FacultyReportOut, ProgramReportOut } from './report.dto.js'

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

  let getFacultyReportUseCase: { execute: ReturnType<typeof vi.fn> }
  let getProgramReportUseCase: { execute: ReturnType<typeof vi.fn> }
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
      ],
    }).compile()

    getFacultyReportUseCase = moduleRef.get(GetFacultyReportUseCase)
    getProgramReportUseCase = moduleRef.get(GetProgramReportUseCase)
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
})
