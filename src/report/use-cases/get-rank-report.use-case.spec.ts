import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { RankType } from '../../employment/entities/rank.entity.js'
import {
  RankReport,
  RanksByType,
  RankUsageItem,
} from '../entities/rank-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetRankReportUseCase } from './get-rank-report.use-case.js'

describe('GetRankReportUseCase', () => {
  const report = new RankReport({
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

  let reportRepository: { getRankReport: ReturnType<typeof vi.fn> }
  let getRankReportUseCase: GetRankReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getRankReport: vi.fn().mockResolvedValue(AppResult.success(report)),
          },
        },
        GetRankReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getRankReportUseCase = moduleRef.get(GetRankReportUseCase)
  })

  it('calls ReportRepository.getRankReport once and returns report', async () => {
    const result = await getRankReportUseCase.execute()

    expect(reportRepository.getRankReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getRankReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(reportRepository, 'getRankReport').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await getRankReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
