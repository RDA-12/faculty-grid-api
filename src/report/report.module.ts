import { Module } from '@nestjs/common'
import { ReportController } from './controllers/report.controller.js'
import { ReportRepository } from './repositories/report.repository.js'
import { GetCourseReportUseCase } from './use-cases/get-course-report.use-case.js'
import { GetFacultyReportUseCase } from './use-cases/get-faculty-report.use-case.js'
import { GetFunctionalTitleReportUseCase } from './use-cases/get-functional-title-report.use-case.js'
import { GetGuestLecturerReportUseCase } from './use-cases/get-guest-lecturer-report.use-case.js'
import { GetInternalLecturerReportUseCase } from './use-cases/get-internal-lecturer-report.use-case.js'
import { GetProgramReportUseCase } from './use-cases/get-program-report.use-case.js'
import { GetRankReportUseCase } from './use-cases/get-rank-report.use-case.js'

/**
 * Handle read-only cross-domain reporting endpoints
 */
@Module({
  controllers: [ReportController],
  providers: [
    ReportRepository,
    GetFacultyReportUseCase,
    GetProgramReportUseCase,
    GetRankReportUseCase,
    GetFunctionalTitleReportUseCase,
    GetInternalLecturerReportUseCase,
    GetGuestLecturerReportUseCase,
    GetCourseReportUseCase,
  ],
})
export class ReportModule {}
