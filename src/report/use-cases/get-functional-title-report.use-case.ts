import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { FunctionalTitleReport } from '../entities/functional-title-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated functional title total and top-3 internal lecturer and staff functional titles
 */
@Injectable()
export class GetFunctionalTitleReportUseCase implements PromiseUseCase<
  void,
  FunctionalTitleReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetFunctionalTitleReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<FunctionalTitleReport>> {
    this.logger.debug(
      'delegating get functional title report to ReportRepository',
    )
    return this.reportRepository.getFunctionalTitleReport()
  }
}
