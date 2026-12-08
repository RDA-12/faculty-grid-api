import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { UnexpectedException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'

type FacultyReportRow = {
  totalFaculties: number
  totalPrograms: number
  totalInternalLecturers: number
  totalStaff: number
}

type ProgramReportRow = {
  totalPrograms: number
  bachelorPrograms: number
  masterPrograms: number
  doctoratePrograms: number
  totalCourses: number
  totalInternalLecturers: number
  totalProgramStaff: number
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

  async getProgramReport(): Promise<AppResult<ProgramReport>> {
    try {
      this.logger.debug('start getting program report')
      const rows = await this.dataSource.query<ProgramReportRow[]>(
        `SELECT
          p."totalPrograms",
          p."bachelorPrograms",
          p."masterPrograms",
          p."doctoratePrograms",
          (SELECT COUNT(*)::int FROM "courses" WHERE "deleted_at" IS NULL) AS "totalCourses",
          (SELECT COUNT(*)::int FROM "lecturers" WHERE "deleted_at" IS NULL AND "type" = $4) AS "totalInternalLecturers",
          (SELECT COUNT(*)::int FROM "staff" WHERE "deleted_at" IS NULL AND "program_id" IS NOT NULL) AS "totalProgramStaff"
        FROM (
          SELECT
            COUNT(*)::int AS "totalPrograms",
            COUNT(*) FILTER (WHERE "degree_level" = $1)::int AS "bachelorPrograms",
            COUNT(*) FILTER (WHERE "degree_level" = $2)::int AS "masterPrograms",
            COUNT(*) FILTER (WHERE "degree_level" = $3)::int AS "doctoratePrograms"
          FROM "programs"
          WHERE "deleted_at" IS NULL
        ) p`,
        [
          ProgramDegreeLevel.bachelor,
          ProgramDegreeLevel.master,
          ProgramDegreeLevel.doctorate,
          LecturerType.internal,
        ],
      )
      const row = rows[0]
      const report = new ProgramReport({
        totalPrograms: Number(row?.totalPrograms ?? 0),
        programsByDegreeLevel: new ProgramsByDegreeLevel({
          bachelor: Number(row?.bachelorPrograms ?? 0),
          master: Number(row?.masterPrograms ?? 0),
          doctorate: Number(row?.doctoratePrograms ?? 0),
        }),
        totalCourses: Number(row?.totalCourses ?? 0),
        totalInternalLecturers: Number(row?.totalInternalLecturers ?? 0),
        totalProgramStaff: Number(row?.totalProgramStaff ?? 0),
      })
      this.logger.debug('program report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get program report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }
}
