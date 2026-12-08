import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { ProgramReport } from '../entities/program-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated program, degree level, course, internal lecturer, and program staff counts
 */
@Injectable()
export class GetProgramReportUseCase implements PromiseUseCase<
  void,
  ProgramReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetProgramReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<ProgramReport>> {
    this.logger.debug('delegating get program report to ReportRepository')
    return this.reportRepository.getProgramReport()
  }
}
