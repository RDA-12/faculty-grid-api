import { Injectable, Logger } from '@nestjs/common'
import type { AppResult } from '../../common/app-result.js'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { CourseReport } from '../entities/course-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'

/**
 * Use case to get aggregated course totals, breakdowns, and top-3 faculties and programs
 */
@Injectable()
export class GetCourseReportUseCase implements PromiseUseCase<
  void,
  CourseReport
> {
  constructor(private readonly reportRepository: ReportRepository) {
    this.logger = new Logger('GetCourseReportUseCase')
  }

  private readonly logger: Logger

  async execute(): Promise<AppResult<CourseReport>> {
    this.logger.debug('delegating get course report to ReportRepository')
    return this.reportRepository.getCourseReport()
  }
}
