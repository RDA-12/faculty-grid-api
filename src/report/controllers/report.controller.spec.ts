import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { User } from '../../user/entities/user.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import { GetFacultyReportUseCase } from '../use-cases/get-faculty-report.use-case.js'
import { ReportController } from './report.controller.js'
import { FacultyReportOut } from './report.dto.js'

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

  let getFacultyReportUseCase: { execute: ReturnType<typeof vi.fn> }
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
      ],
    }).compile()

    getFacultyReportUseCase = moduleRef.get(GetFacultyReportUseCase)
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
})
