import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { FacultyReport } from '../entities/faculty-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated faculty, program, internal lecturer, and staff counts
 */
@Injectable()
export class GetFacultyReportUseCase implements PromiseUseCase<
  void,
  FacultyReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetFacultyReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<FacultyReport>> {
    this.logger.debug('delegating get faculty report to ReportRepository')
    return this.reportRepository.getFacultyReport()
  }
}
