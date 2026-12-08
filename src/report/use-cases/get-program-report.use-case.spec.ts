import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetProgramReportUseCase } from './get-program-report.use-case.js'

describe('GetProgramReportUseCase', () => {
  const report = new ProgramReport({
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

  let reportRepository: { getProgramReport: ReturnType<typeof vi.fn> }
  let getProgramReportUseCase: GetProgramReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getProgramReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetProgramReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getProgramReportUseCase = moduleRef.get(GetProgramReportUseCase)
  })

  it('calls ReportRepository.getProgramReport once and returns report', async () => {
    const result = await getProgramReportUseCase.execute()

    expect(reportRepository.getProgramReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getProgramReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(reportRepository, 'getProgramReport').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await getProgramReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
