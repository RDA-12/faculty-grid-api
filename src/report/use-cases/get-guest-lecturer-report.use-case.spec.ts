import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  GuestLecturerReport,
  LecturersByAcademicDegree,
} from '../entities/lecturer-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetGuestLecturerReportUseCase } from './get-guest-lecturer-report.use-case.js'

describe('GetGuestLecturerReportUseCase', () => {
  const report = new GuestLecturerReport({
    total: 5,
    byAcademicDegree: new LecturersByAcademicDegree({
      bachelor: 0,
      master: 2,
      doctorate: 3,
    }),
  })

  let reportRepository: { getGuestLecturerReport: ReturnType<typeof vi.fn> }
  let getGuestLecturerReportUseCase: GetGuestLecturerReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getGuestLecturerReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetGuestLecturerReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getGuestLecturerReportUseCase = moduleRef.get(GetGuestLecturerReportUseCase)
  })

  it('calls ReportRepository.getGuestLecturerReport once and returns report', async () => {
    const result = await getGuestLecturerReportUseCase.execute()

    expect(reportRepository.getGuestLecturerReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getGuestLecturerReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(reportRepository, 'getGuestLecturerReport').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await getGuestLecturerReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
