import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { UnexpectedException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import {
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { RankType } from '../../employment/entities/rank.entity.js'
import { LecturerType } from '../../lecturer/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  CourseReport,
  CoursesByCourseType,
  CoursesByDeliveryType,
  FacultyCourseUsageItem,
  ProgramCourseUsageItem,
} from '../entities/course-report.entity.js'
import {
  FacultyLecturerUsageItem,
  GuestLecturerReport,
  InternalLecturerReport,
  LecturersByAcademicDegree,
  LecturersByEmploymentStatus,
  ProgramLecturerUsageItem,
} from '../entities/lecturer-report.entity.js'
import {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
import { FacultyReport } from '../entities/faculty-report.entity.js'
import {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
import {
  RankReport,
  RanksByType,
  RankUsageItem,
} from '../entities/rank-report.entity.js'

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

type RankUsageRow = {
  id: string
  name: string
  shortName: string
  type: RankType
  count: number
}

type RankReportRow = {
  totalRanks: number
  asnRanks: number
  militaryRanks: number
  topLecturerRanks: RankUsageRow[] | string
  topStaffRanks: RankUsageRow[] | string
}

type FunctionalTitleUsageRow = {
  id: string
  name: string
  count: number
}

type FunctionalTitleReportRow = {
  totalFunctionalTitles: number
  topLecturerFunctionalTitles: FunctionalTitleUsageRow[] | string
  topStaffFunctionalTitles: FunctionalTitleUsageRow[] | string
}

type FacultyLecturerUsageRow = {
  id: string
  name: string
  count: number
}

type ProgramLecturerUsageRow = {
  id: string
  name: string
  degreeLevel: ProgramDegreeLevel
  count: number
}

type InternalLecturerReportRow = {
  total: number
  asnCount: number
  militaryCount: number
  contractCount: number
  bachelorCount: number
  masterCount: number
  doctorateCount: number
  topFaculties: FacultyLecturerUsageRow[] | string
  topPrograms: ProgramLecturerUsageRow[] | string
}

type GuestLecturerReportRow = {
  total: number
  bachelorCount: number
  masterCount: number
  doctorateCount: number
}

type FacultyCourseUsageRow = {
  id: string
  name: string
  count: number
}

type ProgramCourseUsageRow = {
  id: string
  name: string
  degreeLevel: ProgramDegreeLevel
  count: number
}

type CourseReportRow = {
  totalCourses: number
  mandatoryCount: number
  electiveCount: number
  theoryCount: number
  labworkCount: number
  topFaculties: FacultyCourseUsageRow[] | string
  topPrograms: ProgramCourseUsageRow[] | string
}

function parseJsonArray<T>(raw: T[] | string | null | undefined): T[] {
  return typeof raw === 'string' ? (JSON.parse(raw) as T[]) : (raw ?? [])
}

function parseRankUsageRows(
  raw: RankUsageRow[] | string | null | undefined,
): RankUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new RankUsageItem({
        id: item.id,
        name: item.name,
        shortName: item.shortName,
        type: item.type,
        count: Number(item.count),
      }),
  )
}

function parseFunctionalTitleUsageRows(
  raw: FunctionalTitleUsageRow[] | string | null | undefined,
): FunctionalTitleUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new FunctionalTitleUsageItem({
        id: item.id,
        name: item.name,
        count: Number(item.count),
      }),
  )
}

function parseFacultyLecturerUsageRows(
  raw: FacultyLecturerUsageRow[] | string | null | undefined,
): FacultyLecturerUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new FacultyLecturerUsageItem({
        id: item.id,
        name: item.name,
        count: Number(item.count),
      }),
  )
}

function parseFacultyCourseUsageRows(
  raw: FacultyCourseUsageRow[] | string | null | undefined,
): FacultyCourseUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new FacultyCourseUsageItem({
        id: item.id,
        name: item.name,
        count: Number(item.count),
      }),
  )
}

function parseProgramCourseUsageRows(
  raw: ProgramCourseUsageRow[] | string | null | undefined,
): ProgramCourseUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new ProgramCourseUsageItem({
        id: item.id,
        name: item.name,
        degreeLevel: item.degreeLevel,
        count: Number(item.count),
      }),
  )
}

function parseProgramLecturerUsageRows(
  raw: ProgramLecturerUsageRow[] | string | null | undefined,
): ProgramLecturerUsageItem[] {
  return parseJsonArray(raw).map(
    (item) =>
      new ProgramLecturerUsageItem({
        id: item.id,
        name: item.name,
        degreeLevel: item.degreeLevel,
        count: Number(item.count),
      }),
  )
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

  async getRankReport(): Promise<AppResult<RankReport>> {
    try {
      this.logger.debug('start getting rank report')
      const rows = await this.dataSource.query<RankReportRow[]>(
        `SELECT
          r."totalRanks",
          r."asnRanks",
          r."militaryRanks",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  rk."id",
                  rk."name",
                  rk."short_name" AS "shortName",
                  rk."type",
                  COUNT(l."id")::int AS "count"
                FROM "ranks" rk
                INNER JOIN "lecturers" l
                  ON l."rank_id" = rk."id" AND l."deleted_at" IS NULL
                WHERE rk."deleted_at" IS NULL
                GROUP BY rk."id", rk."name", rk."short_name", rk."type"
                ORDER BY COUNT(l."id") DESC, rk."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topLecturerRanks",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  rk."id",
                  rk."name",
                  rk."short_name" AS "shortName",
                  rk."type",
                  COUNT(s."id")::int AS "count"
                FROM "ranks" rk
                INNER JOIN "staff" s
                  ON s."rank_id" = rk."id" AND s."deleted_at" IS NULL
                WHERE rk."deleted_at" IS NULL
                GROUP BY rk."id", rk."name", rk."short_name", rk."type"
                ORDER BY COUNT(s."id") DESC, rk."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topStaffRanks"
        FROM (
          SELECT
            COUNT(*)::int AS "totalRanks",
            COUNT(*) FILTER (WHERE "type" = $1)::int AS "asnRanks",
            COUNT(*) FILTER (WHERE "type" = $2)::int AS "militaryRanks"
          FROM "ranks"
          WHERE "deleted_at" IS NULL
        ) r`,
        [RankType.asn, RankType.military],
      )
      const row = rows[0]
      const report = new RankReport({
        totalRanks: Number(row?.totalRanks ?? 0),
        ranksByType: new RanksByType({
          asn: Number(row?.asnRanks ?? 0),
          military: Number(row?.militaryRanks ?? 0),
        }),
        topLecturerRanks: parseRankUsageRows(row?.topLecturerRanks),
        topStaffRanks: parseRankUsageRows(row?.topStaffRanks),
      })
      this.logger.debug('rank report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get rank report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getFunctionalTitleReport(): Promise<AppResult<FunctionalTitleReport>> {
    try {
      this.logger.debug('start getting functional title report')
      const rows = await this.dataSource.query<FunctionalTitleReportRow[]>(
        `SELECT
          (SELECT COUNT(*)::int FROM "functional_titles" WHERE "deleted_at" IS NULL) AS "totalFunctionalTitles",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  ft."id",
                  ft."name",
                  COUNT(l."id")::int AS "count"
                FROM "functional_titles" ft
                INNER JOIN "lecturers" l
                  ON l."functional_title_id" = ft."id"
                  AND l."deleted_at" IS NULL
                  AND l."type" = $1
                WHERE ft."deleted_at" IS NULL
                GROUP BY ft."id", ft."name"
                ORDER BY COUNT(l."id") DESC, ft."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topLecturerFunctionalTitles",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  ft."id",
                  ft."name",
                  COUNT(s."id")::int AS "count"
                FROM "functional_titles" ft
                INNER JOIN "staff" s
                  ON s."functional_title_id" = ft."id"
                  AND s."deleted_at" IS NULL
                WHERE ft."deleted_at" IS NULL
                GROUP BY ft."id", ft."name"
                ORDER BY COUNT(s."id") DESC, ft."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topStaffFunctionalTitles"`,
        [LecturerType.internal],
      )
      const row = rows[0]
      const report = new FunctionalTitleReport({
        totalFunctionalTitles: Number(row?.totalFunctionalTitles ?? 0),
        topLecturerFunctionalTitles: parseFunctionalTitleUsageRows(
          row?.topLecturerFunctionalTitles,
        ),
        topStaffFunctionalTitles: parseFunctionalTitleUsageRows(
          row?.topStaffFunctionalTitles,
        ),
      })
      this.logger.debug('functional title report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get functional title report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getInternalLecturerReport(): Promise<
    AppResult<InternalLecturerReport>
  > {
    try {
      this.logger.debug('start getting internal lecturer report')
      const rows = await this.dataSource.query<InternalLecturerReportRow[]>(
        `SELECT
          l."total",
          l."asnCount",
          l."militaryCount",
          l."contractCount",
          l."bachelorCount",
          l."masterCount",
          l."doctorateCount",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  f."id",
                  f."name",
                  COUNT(lec."id")::int AS "count"
                FROM "faculties" f
                INNER JOIN "programs" p
                  ON p."faculty_id" = f."id" AND p."deleted_at" IS NULL
                INNER JOIN "lecturers" lec
                  ON lec."program_id" = p."id"
                  AND lec."deleted_at" IS NULL
                  AND lec."type" = $1
                WHERE f."deleted_at" IS NULL
                GROUP BY f."id", f."name"
                ORDER BY COUNT(lec."id") DESC, f."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topFaculties",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC, t."degreeLevel" ASC)
              FROM (
                SELECT
                  p."id",
                  p."name",
                  p."degree_level" AS "degreeLevel",
                  COUNT(lec."id")::int AS "count"
                FROM "programs" p
                INNER JOIN "lecturers" lec
                  ON lec."program_id" = p."id"
                  AND lec."deleted_at" IS NULL
                  AND lec."type" = $1
                WHERE p."deleted_at" IS NULL
                GROUP BY p."id", p."name", p."degree_level"
                ORDER BY COUNT(lec."id") DESC, p."name" ASC, p."degree_level" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topPrograms"
        FROM (
          SELECT
            COUNT(*)::int AS "total",
            COUNT(*) FILTER (WHERE "employment_status" = $2)::int AS "asnCount",
            COUNT(*) FILTER (WHERE "employment_status" = $3)::int AS "militaryCount",
            COUNT(*) FILTER (WHERE "employment_status" = $4)::int AS "contractCount",
            COUNT(*) FILTER (WHERE "academic_degree" = $5)::int AS "bachelorCount",
            COUNT(*) FILTER (WHERE "academic_degree" = $6)::int AS "masterCount",
            COUNT(*) FILTER (WHERE "academic_degree" = $7)::int AS "doctorateCount"
          FROM "lecturers"
          WHERE "deleted_at" IS NULL AND "type" = $1
        ) l`,
        [
          LecturerType.internal,
          EmploymentStatus.asn,
          EmploymentStatus.military,
          EmploymentStatus.contract,
          AcademicDegree.bachelor,
          AcademicDegree.master,
          AcademicDegree.doctorate,
        ],
      )
      const row = rows[0]
      const report = new InternalLecturerReport({
        total: Number(row?.total ?? 0),
        byEmploymentStatus: new LecturersByEmploymentStatus({
          asn: Number(row?.asnCount ?? 0),
          military: Number(row?.militaryCount ?? 0),
          contract: Number(row?.contractCount ?? 0),
        }),
        byAcademicDegree: new LecturersByAcademicDegree({
          bachelor: Number(row?.bachelorCount ?? 0),
          master: Number(row?.masterCount ?? 0),
          doctorate: Number(row?.doctorateCount ?? 0),
        }),
        topFaculties: parseFacultyLecturerUsageRows(row?.topFaculties),
        topPrograms: parseProgramLecturerUsageRows(row?.topPrograms),
      })
      this.logger.debug('internal lecturer report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get internal lecturer report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getGuestLecturerReport(): Promise<AppResult<GuestLecturerReport>> {
    try {
      this.logger.debug('start getting guest lecturer report')
      const rows = await this.dataSource.query<GuestLecturerReportRow[]>(
        `SELECT
          COUNT(*)::int AS "total",
          COUNT(*) FILTER (WHERE "academic_degree" = $2)::int AS "bachelorCount",
          COUNT(*) FILTER (WHERE "academic_degree" = $3)::int AS "masterCount",
          COUNT(*) FILTER (WHERE "academic_degree" = $4)::int AS "doctorateCount"
        FROM "lecturers"
        WHERE "deleted_at" IS NULL AND "type" = $1`,
        [
          LecturerType.guest,
          AcademicDegree.bachelor,
          AcademicDegree.master,
          AcademicDegree.doctorate,
        ],
      )
      const row = rows[0]
      const report = new GuestLecturerReport({
        total: Number(row?.total ?? 0),
        byAcademicDegree: new LecturersByAcademicDegree({
          bachelor: Number(row?.bachelorCount ?? 0),
          master: Number(row?.masterCount ?? 0),
          doctorate: Number(row?.doctorateCount ?? 0),
        }),
      })
      this.logger.debug('guest lecturer report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get guest lecturer report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }

  async getCourseReport(): Promise<AppResult<CourseReport>> {
    try {
      this.logger.debug('start getting course report')
      const rows = await this.dataSource.query<CourseReportRow[]>(
        `SELECT
          c."totalCourses",
          c."mandatoryCount",
          c."electiveCount",
          c."theoryCount",
          c."labworkCount",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC)
              FROM (
                SELECT
                  f."id",
                  f."name",
                  COUNT(crs."id")::int AS "count"
                FROM "faculties" f
                INNER JOIN "programs" p
                  ON p."faculty_id" = f."id" AND p."deleted_at" IS NULL
                INNER JOIN "courses" crs
                  ON crs."program_id" = p."id" AND crs."deleted_at" IS NULL
                WHERE f."deleted_at" IS NULL
                GROUP BY f."id", f."name"
                ORDER BY COUNT(crs."id") DESC, f."name" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topFaculties",
          COALESCE(
            (
              SELECT json_agg(t ORDER BY t."count" DESC, t."name" ASC, t."degreeLevel" ASC)
              FROM (
                SELECT
                  p."id",
                  p."name",
                  p."degree_level" AS "degreeLevel",
                  COUNT(crs."id")::int AS "count"
                FROM "programs" p
                INNER JOIN "courses" crs
                  ON crs."program_id" = p."id" AND crs."deleted_at" IS NULL
                WHERE p."deleted_at" IS NULL
                GROUP BY p."id", p."name", p."degree_level"
                ORDER BY COUNT(crs."id") DESC, p."name" ASC, p."degree_level" ASC
                LIMIT 3
              ) t
            ),
            '[]'::json
          ) AS "topPrograms"
        FROM (
          SELECT
            COUNT(*)::int AS "totalCourses",
            COUNT(*) FILTER (WHERE "course_type" = $1)::int AS "mandatoryCount",
            COUNT(*) FILTER (WHERE "course_type" = $2)::int AS "electiveCount",
            COUNT(*) FILTER (WHERE "delivery_type" = $3)::int AS "theoryCount",
            COUNT(*) FILTER (WHERE "delivery_type" = $4)::int AS "labworkCount"
          FROM "courses"
          WHERE "deleted_at" IS NULL
        ) c`,
        [
          CourseType.mandatory,
          CourseType.elective,
          CourseDeliveryType.theory,
          CourseDeliveryType.labwork,
        ],
      )
      const row = rows[0]
      const report = new CourseReport({
        totalCourses: Number(row?.totalCourses ?? 0),
        byCourseType: new CoursesByCourseType({
          mandatory: Number(row?.mandatoryCount ?? 0),
          elective: Number(row?.electiveCount ?? 0),
        }),
        byDeliveryType: new CoursesByDeliveryType({
          theory: Number(row?.theoryCount ?? 0),
          labwork: Number(row?.labworkCount ?? 0),
        }),
        topFaculties: parseFacultyCourseUsageRows(row?.topFaculties),
        topPrograms: parseProgramCourseUsageRows(row?.topPrograms),
      })
      this.logger.debug('course report obtained', { data: report })
      return AppResult.success(report)
    } catch (error) {
      this.logger.error('failed to get course report', { error })
      return AppResult.failed(new UnexpectedException(`${error as Error}`))
    }
  }
}
