import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { UnexpectedException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'

type FacultyReportRow = {
  totalFaculties: number
  totalPrograms: number
  totalInternalLecturers: number
  totalStaff: number
}

/**
 * Read-only repository executing cross-table aggregate queries for reports
 */
@Injectable()
export class ReportRepository {
  constructor(private readonly dataSource: DataSource) {
    this.logger = new Logger('ReportRepository')
  }

  private readonly logger: Logger

  async getFacultyReport(): Promise<AppResult<FacultyReport>> {
    try {
      this.logger.debug('start getting faculty report')
      const rows = await this.dataSource.query<FacultyReportRow[]>(
        `SELECT
          (SELECT COUNT(*)::int FROM "faculties" WHERE "deleted_at" IS NULL) AS "totalFaculties",
          (SELECT COUNT(*)::int FROM "programs" WHERE "deleted_at" IS NULL) AS "totalPrograms",
          (SELECT COUNT(*)::int FROM "lecturers" WHERE "deleted_at" IS NULL AND "type" = $1) AS "totalInternalLecturers",
          (SELECT COUNT(*)::int FROM "staff" WHERE "deleted_at" IS NULL) AS "totalStaff"`,
        [LecturerType.internal],
      )
      const row = rows[0]
      const report = new FacultyReport({
        totalFaculties: Number(row?.totalFaculties ?? 0),
        totalPrograms: Number(row?.totalPrograms ?? 0),
        totalInternalLecturers: Number(row?.totalInternalLecturers ?? 0),
        totalStaff: Number(row?.totalStaff ?? 0),
      })
      this.logger.debug('faculty report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get faculty report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }
}
