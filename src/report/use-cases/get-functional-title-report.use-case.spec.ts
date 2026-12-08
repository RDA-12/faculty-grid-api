import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetFunctionalTitleReportUseCase } from './get-functional-title-report.use-case.js'

describe('GetFunctionalTitleReportUseCase', () => {
  const report = new FunctionalTitleReport({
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

  let reportRepository: { getFunctionalTitleReport: ReturnType<typeof vi.fn> }
  let getFunctionalTitleReportUseCase: GetFunctionalTitleReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getFunctionalTitleReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetFunctionalTitleReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getFunctionalTitleReportUseCase = moduleRef.get(
      GetFunctionalTitleReportUseCase,
    )
  })

  it('calls ReportRepository.getFunctionalTitleReport once and returns report', async () => {
    const result = await getFunctionalTitleReportUseCase.execute()

    expect(reportRepository.getFunctionalTitleReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getFunctionalTitleReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(
      reportRepository,
      'getFunctionalTitleReport',
    ).mockResolvedValueOnce(AppResult.failed(e))

    const result = await getFunctionalTitleReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
