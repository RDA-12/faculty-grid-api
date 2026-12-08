import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { InternalLecturerReport } from '../entities/lecturer-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated internal lecturer counts, breakdowns, and top-3 faculties and programs
 */
@Injectable()
export class GetInternalLecturerReportUseCase implements PromiseUseCase<
  void,
  InternalLecturerReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetInternalLecturerReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<InternalLecturerReport>> {
    this.logger.debug(
      'delegating get internal lecturer report to ReportRepository',
    )
    return this.reportRepository.getInternalLecturerReport()
  }
}
