import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { GuestLecturerReport } from '../entities/lecturer-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated guest lecturer total and breakdown by academic degree
 */
@Injectable()
export class GetGuestLecturerReportUseCase implements PromiseUseCase<
  void,
  GuestLecturerReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetGuestLecturerReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<GuestLecturerReport>> {
    this.logger.debug(
      'delegating get guest lecturer report to ReportRepository',
    )
    return this.reportRepository.getGuestLecturerReport()
  }
}
