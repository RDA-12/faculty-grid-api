import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { RankReport } from '../entities/rank-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated rank totals, breakdown by type, and top-3 lecturer and staff ranks
 */
@Injectable()
export class GetRankReportUseCase implements PromiseUseCase<void, RankReport> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetRankReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<RankReport>> {
    this.logger.debug('delegating get rank report to ReportRepository')
    return this.reportRepository.getRankReport()
  }
}
