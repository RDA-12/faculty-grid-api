import { Module } from '@nestjs/common'
import { ReportController } from './controllers/report.controller.js'
import { ReportRepository } from './repositories/report.repository.js'
import { GetFacultyReportUseCase } from './use-cases/get-faculty-report.use-case.js'

/**
 * Handle read-only cross-domain reporting endpoints
 */
@Module({
  controllers: [ReportController],
  providers: [ReportRepository, GetFacultyReportUseCase],
})
export class ReportModule {}
