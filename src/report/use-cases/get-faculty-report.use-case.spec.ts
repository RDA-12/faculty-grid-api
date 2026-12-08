import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetFacultyReportUseCase } from './get-faculty-report.use-case.js'

describe('GetFacultyReportUseCase', () => {
  const report = new FacultyReport({
    totalFaculties: 3,
    totalPrograms: 12,
    totalInternalLecturers: 45,
    totalStaff: 20,
  })

  let reportRepository: { getFacultyReport: ReturnType<typeof vi.fn> }
  let getFacultyReportUseCase: GetFacultyReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getFacultyReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetFacultyReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getFacultyReportUseCase = moduleRef.get(GetFacultyReportUseCase)
  })

  it('calls ReportRepository.getFacultyReport once and returns report', async () => {
    const result = await getFacultyReportUseCase.execute()

    expect(reportRepository.getFacultyReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getFacultyReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(reportRepository, 'getFacultyReport').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await getFacultyReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
